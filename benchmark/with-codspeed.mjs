/*
 * CodSpeed <-> tinybench bridge for enhanced-resolve benchmarks.
 *
 * Ported from the equivalent wrapper in webpack's
 * test/BenchmarkTestCases.benchmark.mjs. The webpack version additionally
 * handles baseline comparison, MongoDB profiling, and git-root detection —
 * none of which apply here.
 *
 * Why not @codspeed/tinybench-plugin?
 * That package accesses tinybench Task internals (task.fn, task.fnOpts)
 * that were made private in tinybench v6, causing a TypeError in
 * simulation mode. webpack hit the same issue and uses @codspeed/core
 * directly — we follow their lead.
 *
 * Modes (via getCodspeedRunnerMode() from @codspeed/core):
 *   "disabled"   — returns the bench untouched (local runs)
 *   "simulation" — overrides bench.run/runSync for CodSpeed instrumentation
 *                  (instruction-count measurement)
 *   "memory"     — same instrumentation code path as "simulation"; CodSpeed's
 *                  runner collects heap allocations via Massif instead of
 *                  instruction counts. InstrumentHooks.startBenchmark /
 *                  stopBenchmark are identical — the runner decides what to
 *                  sample between them.
 *   "walltime"   — tinybench does the timing, its samples are written where
 *                  CodSpeed's runner expects them
 */

import path from "path";
import { fileURLToPath } from "url";
import {
	InstrumentHooks,
	calculateQuantiles,
	getCodspeedRunnerMode,
	msToNs,
	setupCore,
	teardownCore,
	wrapWithRootFrame,
	writeWalltimeResults,
} from "@codspeed/core";

/** @import { Bench, Task } from "tinybench" */
/** @typedef {() => unknown | Promise<unknown>} Fn */

const repoRoot = path.resolve(
	path.dirname(fileURLToPath(import.meta.url)),
	"..",
);

/**
 * Capture the file that invoked bench.add() so we can build a stable URI
 * for CodSpeed to identify the benchmark.
 * @returns {string} calling file path relative to the repo root
 */
function getCallingFile() {
	const dummy = {};
	const prev = Error.prepareStackTrace;
	const prevLimit = Error.stackTraceLimit;
	Error.stackTraceLimit = 10;
	Error.prepareStackTrace = (_err, trace) => trace;
	Error.captureStackTrace(dummy, getCallingFile);
	const trace = /** @type {NodeJS.CallSite[]} */ (
		/** @type {{ stack: unknown }} */ (dummy).stack
	);
	Error.prepareStackTrace = prev;
	Error.stackTraceLimit = prevLimit;

	let file = /** @type {string} */ (trace[1].getFileName() || "");
	if (file.startsWith("file://")) file = fileURLToPath(file);
	if (!file) return "<unknown>";
	return path.relative(repoRoot, file);
}

// eslint-disable-next-line jsdoc/require-property
/** @typedef {object} EXPECTED_OBJECT */

/**
 * @typedef {{ uri: string, fn: Fn, opts: EXPECTED_OBJECT | undefined }} TaskMeta
 * @type {WeakMap<Bench, Map<string, TaskMeta>>}
 */
const metaMap = new WeakMap();

/**
 * @param {Bench} bench bench
 * @returns {Map<string, TaskMeta>} meta
 */
function getOrCreateMeta(bench) {
	let m = metaMap.get(bench);
	if (!m) {
		m = new Map();
		metaMap.set(bench, m);
	}
	return m;
}

/**
 * @param {Task} task finished task
 * @param {string} uri its CodSpeed URI
 * @param {Bench} bench bench
 * @returns {import("@codspeed/core").Benchmark} what CodSpeed expects
 */
function toWalltimeResult(task, uri, bench) {
	const { error, latency, totalTime } = task.result;
	if (error) throw error;
	const sortedTimesNs = latency.samples.map(msToNs).sort((a, b) => a - b);
	const meanNs = msToNs(latency.mean);
	const stdevNs = msToNs(latency.sd);
	/* eslint-disable camelcase */
	return {
		name: task.name,
		uri,
		config: {
			max_rounds: bench.iterations,
			max_time_ns: msToNs(bench.time),
			min_round_time_ns: null,
			warmup_time_ns: msToNs(bench.warmupTime),
		},
		stats: {
			min_ns: sortedTimesNs[0],
			max_ns: sortedTimesNs[sortedTimesNs.length - 1],
			mean_ns: meanNs,
			stdev_ns: stdevNs,
			...calculateQuantiles({ sortedTimesNs, stdevNs, meanNs }),
			rounds: sortedTimesNs.length,
			total_time: totalTime / 1000,
			iter_per_round: 1,
			warmup_iters: bench.warmupIterations,
		},
	};
	/* eslint-enable camelcase */
}

/**
 * Wrap a tinybench Bench so that its results reach CodSpeed, measured the way
 * the mode asks for. In "disabled" mode the bench is returned as-is.
 * @param {Bench} bench bench
 * @returns {Bench} modified bench
 */
export function withCodSpeed(bench) {
	const mode = getCodspeedRunnerMode();
	if (mode === "disabled") return bench;

	// Its results are made of the samples, which tinybench drops by default
	if (mode === "walltime") bench.retainSamples = true;

	const meta = getOrCreateMeta(bench);
	const rawAdd = bench.add.bind(bench);

	bench.add = (name, fn, opts) => {
		const callingFile = getCallingFile();
		const uri = `${callingFile}::${name}`;
		meta.set(name, { uri, fn, opts });
		return rawAdd(name, mode === "walltime" ? wrapWithRootFrame(fn) : fn, opts);
	};

	const setup = () => {
		setupCore();
		console.log(`[CodSpeed] running in ${mode} mode`);
	};

	const teardown = () => {
		teardownCore();
		console.log(`[CodSpeed] Done running ${bench.tasks.length} benches.`);
		return bench.tasks;
	};

	if (mode === "walltime") {
		bench.run = async () => {
			setup();
			const results = [];
			for (const task of bench.tasks) {
				const { uri } = /** @type {TaskMeta} */ (meta.get(task.name));
				await task.warmup();
				InstrumentHooks.startBenchmark();
				await task.run();
				InstrumentHooks.stopBenchmark();
				InstrumentHooks.setExecutedBenchmark(process.pid, uri);
				results.push(toWalltimeResult(task, uri, bench));
			}
			writeWalltimeResults(results);
			return teardown();
		};
		return bench;
	}

	// --- instrumented mode (simulation or memory) ---

	/**
	 * @param {Fn} fn fn
	 * @param {boolean} isAsync true when is async, otherwise false
	 * @returns {Fn} wrapped fn
	 */
	const wrapFrame = (fn, isAsync) => {
		if (isAsync) {
			// eslint-disable-next-line camelcase
			return async function __codspeed_root_frame__() {
				await fn();
			};
		}
		// eslint-disable-next-line camelcase
		return function __codspeed_root_frame__() {
			fn();
		};
	};

	bench.run = async () => {
		setup();
		for (const task of bench.tasks) {
			const m = /** @type {TaskMeta} */ (meta.get(task.name));

			// Warm-up: run the body a few times to stabilise caches / JIT.
			for (let i = 0; i < bench.iterations - 1; i++) {
				await m.fn();
			}

			// Instrumented run.
			global.gc?.();
			InstrumentHooks.startBenchmark();
			await wrapFrame(m.fn, true)();
			InstrumentHooks.stopBenchmark();
			InstrumentHooks.setExecutedBenchmark(process.pid, m.uri);

			console.log(
				`[CodSpeed] ${
					InstrumentHooks.isInstrumented() ? "Measured" : "Checked"
				} ${m.uri}`,
			);
		}
		return teardown();
	};

	bench.runSync = () => {
		setup();
		for (const task of bench.tasks) {
			const m = /** @type {TaskMeta} */ (meta.get(task.name));
			for (let i = 0; i < bench.iterations - 1; i++) {
				m.fn();
			}
			global.gc?.();
			InstrumentHooks.startBenchmark();
			wrapFrame(m.fn, false)();
			InstrumentHooks.stopBenchmark();
			InstrumentHooks.setExecutedBenchmark(process.pid, m.uri);
			console.log(
				`[CodSpeed] ${
					InstrumentHooks.isInstrumented() ? "Measured" : "Checked"
				} ${m.uri}`,
			);
		}
		return teardown();
	};

	return bench;
}

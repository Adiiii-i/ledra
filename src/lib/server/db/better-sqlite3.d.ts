declare module 'better-sqlite3' {
	export interface Options {
		readonly?: boolean;
		fileMustExist?: boolean;
		timeout?: number;
		verbose?: (message?: unknown, ...additionalArgs: unknown[]) => void;
		nativeBinding?: string;
	}

	export interface RunResult {
		changes: number;
		lastInsertRowid: number | bigint;
	}

	export interface Statement<BindParameters extends unknown[] | Record<string, unknown> = unknown[]> {
		run(...params: BindParameters): RunResult;
		get(...params: BindParameters): unknown;
		all(...params: BindParameters): unknown[];
		iterate(...params: BindParameters): IterableIterator<unknown>;
		pluck(toggleState?: boolean): this;
		expand(toggleState?: boolean): this;
		raw(toggleState?: boolean): this;
	}

	export interface Database {
		prepare<BindParameters extends unknown[] | Record<string, unknown> = unknown[]>(
			source: string
		): Statement<BindParameters>;
		exec(source: string): this;
		pragma(source: string, options?: { simple?: boolean }): unknown;
		transaction<F extends (...args: never[]) => unknown>(fn: F): F;
		close(): this;
	}

	const DatabaseConstructor: {
		new (filename?: string | Buffer, options?: Options): Database;
		(filename?: string | Buffer, options?: Options): Database;
	};

	export default DatabaseConstructor;
}

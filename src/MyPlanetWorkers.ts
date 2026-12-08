import MyPlanetWorker from "./myPlanet.worker?worker&inline";
import type { MyPlanetTask } from "./myPlanet.worker";

interface IJob {
    task: MyPlanetTask;
    isCancelled?: () => boolean;
    resolve: (result: any) => void;
    reject: (err: Error) => void;
}

/**
 * Workers of the planet surface, shared by the terrains and the layers. Heights go before colors.
 */
class MyPlanetWorkers {
    public size: number;
    protected _workers: Worker[] = [];
    protected _idle: Worker[] = [];
    protected _heights: IJob[] = [];
    protected _colors: IJob[] = [];
    protected _running = new Map<number, IJob>();
    protected _id = 0;

    constructor(size: number) {
        this.size = size;
    }

    /**
     * Resolves with null when isCancelled says so before the task starts.
     */
    public run<T>(task: MyPlanetTask, isCancelled?: () => boolean): Promise<T | null> {
        return new Promise<T | null>((resolve, reject) => {
            (task.type === "heights" ? this._heights : this._colors).push({ task, isCancelled, resolve, reject });
            this._next();
        });
    }

    protected _next() {
        while (this._workers.length < this.size && this._idle.length < this._heights.length + this._colors.length) {
            const worker = new MyPlanetWorker();
            worker.onmessage = (e: MessageEvent<{ id: number; result?: unknown; error?: string }>) => {
                const job = this._running.get(e.data.id)!;
                this._running.delete(e.data.id);
                this._idle.push(worker);
                if (e.data.error) {
                    job.reject(new Error(e.data.error));
                } else {
                    job.resolve(e.data.result);
                }
                this._next();
            };
            this._workers.push(worker);
            this._idle.push(worker);
        }

        while (this._idle.length) {
            const job = this._heights.shift() || this._colors.shift();
            if (!job) return;
            if (job.isCancelled?.()) {
                job.resolve(null);
                continue;
            }
            const id = ++this._id;
            this._running.set(id, job);
            this._idle.pop()!.postMessage({ id, task: job.task }, [job.task.grid.buffer]);
        }
    }

    /**
     * Stops the workers, the next task starts them again.
     */
    public terminate() {
        for (const w of this._workers) w.terminate();
        for (const job of this._running.values()) job.reject(new Error("MyPlanet workers are terminated"));
        this._workers = [];
        this._idle = [];
        this._running.clear();
    }
}

export const myPlanetWorkers = new MyPlanetWorkers(Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1)));

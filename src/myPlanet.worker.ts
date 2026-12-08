import {getColors, getHeights} from "./myPlanetField";
import type {IMyPlanetFieldParams} from "./myPlanetField";

export type MyPlanetTask =
    | {
    type: "heights";
    grid: Float64Array;
    n: number;
    params: IMyPlanetFieldParams
} | {
    type: "colors";
    grid: Float64Array;
    n: number;
    size: number;
    params: IMyPlanetFieldParams
};

const scope = self as unknown as {
    onmessage: (e: MessageEvent<{ id: number; task: MyPlanetTask }>) => void;
    postMessage(message: unknown, transfer: Transferable[]): void;
};

scope.onmessage = async (e) => {
    const {id, task} = e.data;
    try {
        if (task.type === "heights") {
            const heights = getHeights(task.grid, task.n, task.params);
            scope.postMessage({id, result: heights}, [heights.buffer]);
        } else {
            const rgba = getColors(task.grid, task.n, task.size, task.params),
                bitmap = await createImageBitmap(new ImageData(rgba as ImageDataArray, task.size, task.size));
            scope.postMessage({id, result: bitmap}, [bitmap]);
        }
    } catch (err) {
        scope.postMessage({id, error: String(err)}, []);
    }
};

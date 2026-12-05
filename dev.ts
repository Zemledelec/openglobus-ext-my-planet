// The page of npm run dev, it isn't published.
import "@openglobus/og/styles";
import { Globe, OpenStreetMap } from "@openglobus/og";
import hello from "./src/index";

const globe = new Globe({
    target: "earth",
    layers: [new OpenStreetMap()],
    fontsSrc: "/node_modules/@openglobus/og/lib/res/fonts",
    extensions: [hello]
});

document.getElementById("add")!.onclick = () => globe.extensions.add(hello);
document.getElementById("remove")!.onclick = () => globe.extensions.remove(hello.id);

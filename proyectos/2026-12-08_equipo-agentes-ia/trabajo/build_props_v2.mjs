import fs from "node:fs";

const shell = JSON.parse(fs.readFileSync(new URL("./props_shell_v2.json", import.meta.url), "utf8"));
const captions = JSON.parse(fs.readFileSync(new URL("./captions_cortado_v2.json", import.meta.url), "utf8"));

const props = { ...shell, captions };
fs.writeFileSync(new URL("./props_v2.json", import.meta.url), JSON.stringify(props, null, 2));
console.log(`props_v2.json listo. overlays=${props.overlays.length} sfx=${props.sfx.length} captions=${props.captions.length}`);

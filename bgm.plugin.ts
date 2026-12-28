import fs from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";

const FOLDER = "public/assets/audio/bgm";
const AUDIO_FILE = /\.(mp3|ogg|m4a|wav)$/i;
const ID = "virtual:bgm-files";
const RESOLVED_ID = `\0${ID}`;

/**
 * Lists the music folder for the app, which cannot read it from the browser:
 * `import files from "virtual:bgm-files"`. Adding, renaming or removing a
 * track is picked up without touching the code.
 */
export function bgmFiles(): Plugin {
	let folder = FOLDER;

	return {
		name: "bgm-files",
		configResolved(config) {
			folder = path.resolve(config.root, FOLDER);
		},
		resolveId(id) {
			if (id === ID) return RESOLVED_ID;
		},
		load(id) {
			if (id !== RESOLVED_ID) return;
			const files = fs.existsSync(folder)
				? fs.readdirSync(folder).filter((file) => AUDIO_FILE.test(file))
				: [];
			return `export default ${JSON.stringify(files.sort())};`;
		},
		configureServer(server) {
			const refresh = (file: string) => {
				if (path.dirname(path.resolve(file)) !== folder) return;
				const { moduleGraph } = server.environments.client;
				const listed = moduleGraph.getModuleById(RESOLVED_ID);
				if (listed) moduleGraph.invalidateModule(listed);
				server.ws.send({ type: "full-reload" });
			};
			server.watcher.on("add", refresh).on("unlink", refresh);
		},
	};
}

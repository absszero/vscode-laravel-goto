import * as vscode from 'vscode';
import { locate } from './Locator';

export class HoverProvider implements vscode.HoverProvider {
	static documentFilter() {
		const filter: vscode.DocumentFilter[] = [
			{
				language: "php",
				scheme: "file"
			},
			{
				language: "blade",
				scheme: "file"
			}
		];

		return filter;
	}

	public async provideHover(document: vscode.TextDocument, position: vscode.Position) {
		const range = new vscode.Range(position, position);
		const place = await locate(document, range);
		if (undefined === place) {
			return;
		}

		let links = this.markdownUri(place.path, place.uris, place.location, place.locations);
		if (place.paths?.size) {
			links = '';
			for (const [path, uris] of place.paths) {
				links += "- " + this.markdownUri(path, uris, place.location, place.locations) + "\n";
			}

			const fsPaths = place.getUniquePaths();
			if (fsPaths.length) {
				const openAllMarkdown = this.markdownOpenAllUri(fsPaths, place.location, place.locations ?? new Map<string, string>);
				links += openAllMarkdown;
			}
		}
		const contents = new vscode.MarkdownString(links);
		contents.isTrusted = true;

		return new vscode.Hover(contents);
	}

	private markdownUri(path: string, uris: vscode.Uri[], location: string, locations?: Map<string, string>) {
		const arg = {
			path,
			uris: uris.map(uri => uri.toString()),
			location,
			locations: Object.fromEntries(locations ?? []),
		};
		const args = encodeURIComponent(JSON.stringify([arg]));
		const commentCommandUri = vscode.Uri.parse(`command:extension.vscode-laravel-goto.open-location?${args}`);
		return `[${path}](${commentCommandUri.toString()})`;
	}

	private markdownOpenAllUri(files: string[], location: string, locations: Map<string, string>) {
		const arg = {files, location, locations: Object.fromEntries(locations)};
		const command = 'extension.vscode-laravel-goto.new-window';
		const args = encodeURI(JSON.stringify([arg]));
		const commentCommandUri = vscode.Uri.parse(`command:${command}?${args}`);
		return `\n\n[Open all files above in new window](${commentCommandUri.toString()})`;
	}
}


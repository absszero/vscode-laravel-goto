import { basename } from 'path';
import * as vscode from 'vscode';
import { Finder } from './Finder';
import { Place } from './Place';
import { findFiles } from './Workspace';
import { Selection } from './Selection';

export interface OpenLocationArgs {
	path: string;
	uris: string[];
	location: string;
	locations?: Record<string, string>;
}

function findPlaceFiles(path: string) {
	return findFiles('**/' + path.replace(/^App\//, 'app/'), null);
}

/**
 * locate files
 *
 * @var {[type]}
 */
export async function locate(document: vscode.TextDocument, range: vscode.Range): Promise<Place | undefined> {
	const selection = Selection.getByDelimiter(document, range);
	if (!selection) {
		return undefined;
	}
	const finder = new Finder(document, selection);
	const place = await finder.getPlace();

	if (place.paths?.size) {
		for (const [path, uris] of place.paths) {
			if (uris.length !== 0) {
				continue;
			}
			place.paths.set(path, await findPlaceFiles(path));
		}
		return place;
	}

	if (place.path) {
		place.uris = await findPlaceFiles(place.path);
		return place;
	}
}

export async function openLocation(args: OpenLocationArgs): Promise<void> {
	if (!args.uris.length) {
		await vscode.window.showWarningMessage(`Laravel Goto: no files found for ${args.path}.`);
		return;
	}

	let uri = vscode.Uri.parse(args.uris[0]);
	if (args.uris.length !== 1) {
		const items = args.uris.map(value => {
			const candidate = vscode.Uri.parse(value);
			return { label: vscode.workspace.asRelativePath(candidate, true), description: candidate.fsPath, uri: candidate };
		});
		const selected = await vscode.window.showQuickPick(items, { placeHolder: `Select a file for ${args.path}` });
		if (!selected) {
			return;
		}
		uri = selected.uri;
	}

	const document = await vscode.workspace.openTextDocument(uri);
	const editor = await vscode.window.showTextDocument(document);
	const location = args.locations?.[basename(uri.path)] ?? args.location;
	if (location.startsWith('@')) {
		await vscode.commands.executeCommand('workbench.action.quickOpen', location);
	} else {
		locateByLocation(editor, location);
	}
}

/**
 * return the range of location
 * @param editor
 * @param location
 */
export function locateByLocation(editor: vscode.TextEditor, location: string) : void {
	if (!location) {
		return;
	}

	const regex = new RegExp(location);
	const match = regex.exec(editor.document.getText());
	if (match) {
		const range = new vscode.Range(
			editor.document.positionAt(match.index),
			editor.document.positionAt(match.index + match[0].length),
		);

		editor.selection = new vscode.Selection(range.start, range.end);
		editor.revealRange(range);
	}
}

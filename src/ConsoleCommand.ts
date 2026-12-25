import * as vscode from 'vscode';
import { Console } from './Console';
import { openLocation } from './Locator';

export default async function consoleCommand() {
	const commands = await (new Console).all();
	if (commands.size === 0) {
		await vscode.window.showWarningMessage('Laravel Goto: No commands found');
		return;
	}

	const items = Array.from(commands, ([signature, { place, description }]) => ({
		label: signature,
		description,
		detail: vscode.workspace.asRelativePath(place.uris[0]),
		place,
	})).sort((a, b) => a.label.localeCompare(b.label));

	const selected = await vscode.window.showQuickPick(items, {
		placeHolder: 'Select a command',
		matchOnDescription: true,
		matchOnDetail: true,
	});
	if (!selected) {
		return;
	}

	await openLocation({
		path: selected.place.path,
		uris: selected.place.uris.map(uri => uri.toString()),
		location: selected.place.location,
	});
}

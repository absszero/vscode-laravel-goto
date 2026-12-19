import * as vscode from 'vscode';
import { Router } from './Router';
import { findFiles } from './Workspace';
import { openLocation } from './Locator';
import { RouteItem } from './RouteItem';
import { LogManager } from './LogManager';

export default async function () {
	const logManager = new LogManager('ControllerCommand');
	const uris = (new Router).uris();
	const quickPick = vscode.window.createQuickPick<RouteItem>();
	quickPick.matchOnDetail = true;

	// insert a separator between difference controllers
	let lastController = '';
	const items: RouteItem[] = [];
	Array.from(uris.values()).forEach((item) => {
		if (item.controller !== lastController) {
			lastController = item.controller;
			const separator = new RouteItem();
			separator.label = item.controller;
			separator.kind = vscode.QuickPickItemKind.Separator;
			items.push(separator);
		}
		items.push(item);
	});
	quickPick.items = items;

	if (0 === quickPick.items.length) {
		logManager.error('No routes found.');
		await vscode.window.showInformationMessage('No routes found.');
		return;
	}

	quickPick.placeholder = 'Select a route';

	quickPick.onDidChangeValue((value) => {
		if (value.startsWith('/')) {
			quickPick.value = value.slice(1);
		}
	});
	quickPick.onDidAccept(async () => {
		quickPick.hide();

		const item = quickPick.selectedItems[0];
		if (undefined === item) {
			return;
		}

		const place = item.place;
		if (undefined === place) {
			return;
		}

		if (place.path) {
			place.uris = await findFiles('**/' + place.path, null);
		}

		await openLocation({
			path: place.path,
			uris: place.uris.map(uri => uri.toString()),
			location: place.location,
			locations: Object.fromEntries(place.locations ?? []),
		});
	});

	quickPick.show();
}

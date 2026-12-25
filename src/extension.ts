import * as vscode from 'vscode';
import { HoverProvider } from './HoverProvider';
import Command from './Command';
import { Router } from './Router';
import { setDevMode } from './LogManager';
import { IOpenAllArgs } from './IOpenAllArgs';
import { newWindow, openAllFiles } from './OpenCommand';
import controllerCommand from './ControllerCommand';
import logCommand from './LogCommand';
import consoleCommand from './ConsoleCommand';
import { openLocation, OpenLocationArgs } from './Locator';

export async function activate(context: vscode.ExtensionContext) {
	setDevMode(context.extensionMode);

	const hoverDispose = vscode.languages.registerHoverProvider(HoverProvider.documentFilter(), new HoverProvider());
	context.subscriptions.push(hoverDispose);

	const commandDispose = vscode.commands.registerTextEditorCommand('extension.vscode-laravel-goto', Command);
	context.subscriptions.push(commandDispose);

	const openLocationDispose = vscode.commands.registerCommand(
		'extension.vscode-laravel-goto.open-location',
		(args: OpenLocationArgs) => openLocation(args)
	);
	context.subscriptions.push(openLocationDispose);

	const newWindowDispose = vscode.commands.registerCommand(
		'extension.vscode-laravel-goto.new-window',
		(args) => newWindow(context, args as IOpenAllArgs)
	);
	context.subscriptions.push(newWindowDispose);
	await openAllFiles(context);

	const controllerDispose = vscode.commands.registerCommand(
		'extension.vscode-laravel-goto.controller',
		controllerCommand
	);
	context.subscriptions.push(controllerDispose);

	const logDispose = vscode.commands.registerCommand(
		'extension.vscode-laravel-goto.log',
		logCommand
	);
	context.subscriptions.push(logDispose);

	const consoleDispose = vscode.commands.registerCommand(
		'extension.vscode-laravel-goto.command',
		consoleCommand
	);
	context.subscriptions.push(consoleDispose);

	const router = new Router;
	await router.update();
	const watcher = router.watch();
	context.subscriptions.push(watcher);
}


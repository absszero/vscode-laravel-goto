import * as assert from 'assert';
import * as vscode from 'vscode';
import { beforeEach, after } from 'mocha';
import * as sinon from 'sinon';
import { replace, testFixturesDirPath } from './Utils';
import * as Locator from '../../Locator';
import * as workspace from '../../Workspace';
import { Finder } from '../../Finder';
import { Place } from '../../Place';

let editor : vscode.TextEditor;
suite('Locator Test Suite', () => {
	beforeEach(async () => {
        const document = await vscode.workspace.openTextDocument({language: 'php'});
		editor = await vscode.window.showTextDocument(document);
	});

	after(async () => {
		return await vscode.commands.executeCommand('workbench.action.closeAllEditors');
	});

	teardown(() => {
		sinon.restore();
	});

	test('locateByLocation', async () => {
		await replace(editor, `return [
			'hello' => 'Hello',
		];`);

		// not matched
		Locator.locateByLocation(editor, "(['\"]{1})" + 'Hi' + "\\1\\s*=>");
		let text = editor.document.getText(editor.selection).trim();
		assert.strictEqual(text, '');

		// matched
		Locator.locateByLocation(editor, "(['\"]{1})" + 'hello' + "\\1\\s*=>");
		text = editor.document.getText(editor.selection).trim();
		assert.strictEqual(text, `'hello' =>`);
	});

	test('opens and locates in the already active document', async () => {
		await replace(editor, `return ['hello' => 'Hello'];`);
		await Locator.openLocation({
			path: 'current.php',
			uris: [editor.document.uri.toString()],
			location: "['\"]hello['\"]\\s*=>",
		});

		const active = vscode.window.activeTextEditor;
		assert.strictEqual(active?.document, editor.document);
		assert.strictEqual(active?.document.getText(active.selection), "'hello' =>");
		assert.strictEqual(active?.viewColumn, editor.viewColumn);
		assert.ok(vscode.window.visibleTextEditors.some(visible => visible === editor));
	});

	test('selects a matching file and uses its location override', async () => {
		const en = vscode.Uri.file(testFixturesDirPath('/resources/lang/en/messages.php'));
		const tw = vscode.Uri.file(testFixturesDirPath('/resources/lang/tw/messages.php'));
		const another = vscode.Uri.file(testFixturesDirPath('/resources/lang/another/messages.php'));
		const selected = { label: 'tw', uri: tw };
		const pick = sinon.stub(vscode.window, 'showQuickPick').resolves(selected);

		await Locator.openLocation({
			path: 'messages.php',
			uris: [en.toString(), tw.toString(), another.toString()],
			location: 'not present',
			locations: { ['messages.php']: "['\"]welcome['\"]\\s*=>" },
		});

		const candidates = pick.firstCall.args[0];
		assert.ok(Array.isArray(candidates));
		assert.strictEqual(candidates.length, 3);
		const active = vscode.window.activeTextEditor;
		assert.strictEqual(active?.document.uri.toString(), tw.toString());
		assert.strictEqual(active?.document.getText(active.selection), "'welcome' =>");
		assert.strictEqual(active?.viewColumn, editor.viewColumn);
	});

	test('does not open a file when the candidate selection is cancelled', async () => {
		sinon.stub(vscode.window, 'showQuickPick').resolves(undefined);

		await Locator.openLocation({
			path: 'messages.php',
			uris: [
				vscode.Uri.file(testFixturesDirPath('/resources/lang/en/messages.php')).toString(),
				vscode.Uri.file(testFixturesDirPath('/resources/lang/tw/messages.php')).toString(),
			],
			location: 'welcome',
		});

		assert.strictEqual(vscode.window.activeTextEditor?.document, editor.document);
	});

	test('warns when no candidate files exist', async () => {
		const warning = sinon.stub(vscode.window, 'showWarningMessage').resolves(undefined);
		await Locator.openLocation({ path: 'missing.php', uris: [], location: '' });
		assert.ok(warning.calledOnce);
		assert.ok(warning.firstCall.args[0].includes('missing.php'));
	});

	test('searches all matching files for navigation', async () => {
		await replace(editor, "config('|app.timezone');");
		sinon.stub(Finder.prototype, 'getPlace').resolves(new Place({
			path: 'config/app.php',
			uris: [],
			location: '',
		}));
		const findFiles = sinon.stub(workspace, 'findFiles').resolves([]);

		await Locator.locate(editor.document, editor.selection);

		assert.ok(findFiles.calledOnceWithExactly('**/config/app.php', null));
	});

	test('searches for App namespace paths in the lowercase app directory', async () => {
		await replace(editor, "config('|app.timezone');");
		const uri = vscode.Uri.file(testFixturesDirPath('/app/Http/Controllers/HelloController.php'));
		sinon.stub(Finder.prototype, 'getPlace').resolves(new Place({
			path: 'App/Http/Controllers/HelloController.php',
			uris: [],
			location: '',
		}));
		const findFiles = sinon.stub(workspace, 'findFiles').resolves([uri]);

		const place = await Locator.locate(editor.document, editor.selection);

		assert.ok(findFiles.calledOnceWithExactly('**/app/Http/Controllers/HelloController.php', null));
		assert.deepStrictEqual(place?.uris, [uri]);
	});

	test('normalizes only leading App namespace paths in multiple paths', async () => {
		await replace(editor, "config('|app.timezone');");
		const uri = vscode.Uri.file(testFixturesDirPath('/app/User.php'));
		const paths = new Map<string, vscode.Uri[]>([
			['App/User.php', []],
			['other/App/User.php', []],
			['App/Existing.php', [uri]],
		]);
		sinon.stub(Finder.prototype, 'getPlace').resolves(new Place({
			path: 'App/User.php',
			paths,
			uris: [],
			location: '',
		}));
		const findFiles = sinon.stub(workspace, 'findFiles').resolves([uri]);

		const place = await Locator.locate(editor.document, editor.selection);

		assert.strictEqual(findFiles.callCount, 2);
		assert.ok(findFiles.firstCall.calledWithExactly('**/app/User.php', null));
		assert.ok(findFiles.secondCall.calledWithExactly('**/other/App/User.php', null));
		assert.deepStrictEqual(place?.paths?.get('App/User.php'), [uri]);
		assert.deepStrictEqual(place?.paths?.get('App/Existing.php'), [uri]);
	});
});

import * as assert from 'assert';
import * as sinon from 'sinon';
import * as vscode from 'vscode';
import * as locator from '../../Locator';
import { Console } from '../../Console';
import { Place } from '../../Place';
import consoleCommand from '../../ConsoleCommand';

const command = (path: string, description = '') => ({
	place: new Place({ path, location: '', uris: [vscode.Uri.file('/app/' + path)] }),
	description,
});

suite('ConsoleCommand Test Suite', () => {
	teardown(() => sinon.restore());

	test('sorts commands and opens the selected file', async () => {
		sinon.stub(Console.prototype, 'all').resolves(new Map([['b:two', command('Two.php')], ['a:one', command('One.php', 'First command')]]));
		const pick = sinon.stub(vscode.window, 'showQuickPick').callsFake(async items => (await items)[0]);
		const open = sinon.stub(locator, 'openLocation').resolves();
		await consoleCommand();
		const items = await pick.firstCall.args[0] as vscode.QuickPickItem[];
		assert.deepStrictEqual(items.map(item => item.label), ['a:one', 'b:two']);
		assert.strictEqual(items[0].description, 'First command');
		assert.strictEqual(items[0].detail, vscode.workspace.asRelativePath(vscode.Uri.file('/app/One.php')));
		assert.strictEqual(pick.firstCall.args[1]?.matchOnDescription, true);
		assert.strictEqual(pick.firstCall.args[1]?.matchOnDetail, true);
		assert.deepStrictEqual(open.firstCall.args[0].uris, [vscode.Uri.file('/app/One.php').toString()]);
	});

	test('warns when no commands are found', async () => {
		sinon.stub(Console.prototype, 'all').resolves(new Map);
		const warn = sinon.stub(vscode.window, 'showWarningMessage').resolves(undefined);
		await consoleCommand();
		assert.ok(warn.calledOnce);
	});
});

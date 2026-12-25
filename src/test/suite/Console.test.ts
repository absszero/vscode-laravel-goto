import { Uri } from 'vscode';
import * as sinon from 'sinon';
import * as assert from 'assert';
import { Console } from '../../Console';
import { afterEach } from 'mocha';
import * as workspace from '../../Workspace';
import * as utils from './Utils';

suite('Console Test Suite', () => {
	afterEach(() => {
		sinon.restore();
	});

	test('all', async () => {
		const subFindFiles = sinon.stub(workspace, 'findFiles');
		const path = utils.testFixturesDirPath('/app/Console/');
		const kernel = Uri.file(path + '/Kernel.php');
		const files = [
			Uri.file(path + '/Commands/SayHello.php'),
			Uri.file(path + '/Commands/Subdir/SendEmails.php'),
		];
		const registerCmd = Uri.file(path + '/Commands/SayGoodbye.php');
		subFindFiles.onCall(0).resolves([kernel]);
		subFindFiles.onCall(1).resolves(files);
		subFindFiles.onCall(2).resolves([registerCmd]);
		const commands = await (new Console).all();

		assert.strictEqual(commands.get("app:say-hello")?.place.path, 'SayHello.php');
		assert.strictEqual(commands.get("app:send-mails")?.place.path, 'SendEmails.php');
		assert.strictEqual(commands.get("app:say-goodbye")?.place.path, 'Console/Commands/SayGoodbye.php');
		assert.deepStrictEqual(commands.get("app:say-goodbye")?.place.uris, [registerCmd]);
		assert.strictEqual(commands.get("app:say-hello")?.description, 'Command description');
		assert.strictEqual(commands.get("app:say-goodbye")?.description, 'Command description');
	});

	test('reads static descriptions and keeps commands with unsupported descriptions', async () => {
		const kernel = Uri.file('/app/Console/Kernel.php');
		const registered = Uri.file('/app/Console/Commands/Override.php');
		const inputs = [
			['single-escapes', String.raw`protected $description = 'It\'s "done" \\ \n';`, String.raw`It's "done" \\ \n`],
			['double-escapes', String.raw`protected $description = "It's \n\"quoted\" \\ \x41";`, String.raw`It's \n"quoted" \\ \x41`],
			['empty', `protected $description = '';`, ''],
			['concatenation', String.raw`protected $description = 'Hello' . ' world';`, ''],
			['missing', '', ''],
			['duplicate', String.raw`protected $description = 'Old description';`, 'New description'],
		];
		const files = inputs.map(([name]) => Uri.file(`/app/Console/Commands/${name}.php`));
		const findFiles = sinon.stub(workspace, 'findFiles');
		findFiles.onCall(0).resolves([kernel]);
		findFiles.onCall(1).resolves(files);
		findFiles.onCall(2).resolves([registered]);
		const contents = new Map<string, string>([
			[kernel.fsPath, String.raw`protected $commands = [
				App\Console\Commands\Override::class,
			];
			protected function commands(): void { $this->load(__DIR__.'/Commands'); }`],
			[registered.fsPath, `protected $signature = 'duplicate';\nprotected $description = 'New description';`],
			...inputs.map(([name, description], index): [string, string] => [
				files[index].fsPath, `protected $signature = '${name}';\n${description}`,
			]),
		]);
		sinon.stub(workspace, 'getFileContent').callsFake(async uri => {
			assert.ok(uri instanceof Uri);
			const content = contents.get(uri.fsPath);
			assert.notStrictEqual(content, undefined);
			return content!;
		});

		const commands = await (new Console).all();

		for (const [name, , expected] of inputs) {
			assert.strictEqual(commands.get(name)?.description, expected, name);
		}
		assert.deepStrictEqual(commands.get('duplicate')?.place.uris, [registered]);
	});
});

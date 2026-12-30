# GROWI PDF Viewer Plus v0.1.0

GROWI の PDF 添付を、専用の Markdown 記法なしで記事内に表示する試験版。
GROWI v8.0.14 を最初の対象とする。実機での互換性はまだ確認していない。

## できること

- GROWI がアップロード時に生成する同一オリジンの PDF 添付リンクを自動判定し、通常のリンクの下にビューワーを表示。
- 既存の PDF 添付リンクも対象（ファイル名が .pdf で、URL が /attachment/ または /download/ の後に24桁の16進数IDである場合）。
- 画面に近づいたタイミングで遅延読み込み。複数PDF、ページ移動、ページ番号直接入力、ズーム、幅合わせ、折りたたみ、全画面、元リンク、保存リンク。
- PDF内の抽出可能な文字を検索し、該当ページへ移動。検索結果はページ単位で、文字のハイライト・OCRは未実装。
- GROWIのテーマのCSS変数を利用。PDF自体は白背景で表示。
- PDF.js、worker、フォント、CMap、WASMを同梱。CDNや外部のPDF処理サービスなし。
- GROWIの認証付き添付ルートを使用。別ドメインへのリダイレクトは追わない。認証・認可設定を変更しない。
- 1ファイル100MBまで。パスワード付きPDFや取得失敗時は元リンクから開く。

## 導入（GitHubにリポジトリを作成後）

1. GitHubで `growi-plugin-pdf-viewer-plus` という空のリポジトリを作成する。
   GROWIサーバーが認証なしで取得できる公開リポジトリを使う場合は、公開するコードだけを含めること。公開するかどうかは利用者が決める。
2. ZIPを展開すると `growi-plugin-pdf-viewer-plus` フォルダがある。
3. フォルダ内のファイルをリポジトリのルートに置く。**package.json、dist/（隠しフォルダ dist/.vite/manifest.json も含む）** が必須。
   ファイル数が多いためGit CLIを推奨。Windows PowerShellで展開したフォルダを開き、次を実行する。

   ```powershell
   git init
   git add .
   git commit -m "Initial PDF Viewer Plus v0.1.0"
   git branch -M main
   git remote add origin https://github.com/自分のユーザー名/growi-plugin-pdf-viewer-plus.git
   git push -u origin main
   ```

   上記は空の新規リポジトリ用。ユーザー名を実際のものに置換すること。
   Gitがない場合は https://git-scm.com/ からインストール。GitHubへの認証やgitユーザー名の設定が必要な場合がある。
4. GROWIの管理画面 → プラグイン → リポジトリURLに実際のGitHub URLを入力 → インストール → ON。
5. ブラウザを再読み込み（Ctrl+F5）。
6. テスト用記事の編集画面で小さいPDFをドラッグ＆ドロップ、または「＋」→ Filesからアップロードし保存。
   GROWIが生成した添付リンクの直下にビューワーが出れば成功。WindowsからPDFファイルをコピー＆ペーストした際のアップロードがGROWI側でサポートされる場合も同じ仕組みで表示。
   ブラウザがクリップボードからファイルを渡さない場合はD&DまたはFilesを使用。
7. 既存PDF、複数PDF、日本語PDF、検索、別タブ、ダウンロードを確認する。

## 表示例（通常のMarkdown）

`[manual.pdf](/attachment/1234567890abcdef12345678)`

IDは例。実ファイルはGROWIが生成したリンクをそのまま利用する。
.pdf 以外のファイルや普通のリンクは変更しない。PDFの名前が表示されない特殊な添付記法は、今回のバージョンでは対象外になる場合がある。

## トラブルシューティング

- インストール時：GitHubのルートに package.json と dist/.vite/manifest.json が存在するか確認。
- ビューワーが追加されない：プラグインが有効か、ブラウザを再読み込みしたか、編集画面のMarkdownに出たPDFリンクの形式を確認。
- GROWI本体がPDFをアップロードできない場合は、GROWIのファイル保存設定を先に修正する。
- PDFが表示されない：通常リンクで開けるか確認。MongoDB/localから同一オリジンで配信される配置を想定し、クラウドストレージへのリダイレクトは対象外。
- PDF.js用のworkerやフォントが読み込めない場合は、ブラウザF12のConsole/Networkログで404やCSPエラーを確認する。セキュリティ設定を緩和する必要はない。
- 不具合があれば管理画面からプラグインをOFFにし、ブラウザを再読み込み。Markdownや添付データは変更していない。
- GROWIの実際の添付リンク形式、プラグイン管理画面のエラー、F12 Consoleのエラーが次の修正に役立つ。認証情報や非公開PDFは送らないこと。

## 開発

Node.js 24を推奨。npm ci → npm run build。
`dist` はビルド済みなので、通常のインストール時はこの作業は不要。

```sh
npm ci
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

ブラウザテストで別のChromiumを使用する場合は、環境変数 CHROMIUM_PATH を指定する。
ブラウザテストはGROWIの公開プラグインAPIを模した画面で行う。実際のGROWIでのE2Eテストではない。
外部リンクが自動取得されないこと、PDF2件、ページ送り、検索、ズーム、折りたたみを確認済み。

公式の開発仕様: https://docs.growi.org/ja/dev/plugin/script.html
PDF.js: https://github.com/mozilla/pdf.js
第三者ライブラリのライセンスは dist/PDFJS-LICENSE と同梱ライセンスを参照。
プラグイン本体の公開ライセンスは未決定（package.jsonはUNLICENSED）。

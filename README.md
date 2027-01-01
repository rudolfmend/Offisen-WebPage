# Offisen

Landing page for the Offisen - OfficeTech platform.

https://offisen.app

## Working on the website

Static HTML, CSS and JavaScript without a build step or third-party libraries. Comments in the files say what each part does.

- `CSS/style.css`, `JS/site.js`: every page (site bar, search, guide layout). `CSS/home.css`, `JS/home.js`: the home page with the recording demo and the calculator.
- `powershell -ExecutionPolicy Bypass -File tools\preview.ps1` opens the site from this folder.
- After any change of text in the guide, support or privacy pages run `pwsh -File tools/build-search-index.ps1`, then `pwsh -File tools/check-site.ps1 -Root .`.
- A comment `<!-- RELEASE: ... -->` marks what must be decided before the pages go live. The check fails while one is left.
- After a change of a CSS or JavaScript file raise its `?v=` number on all pages.

## Preparing an article from OMA

The site uses static HTML. The [article template](tools/article-templates/article.html) and [tutorial index template](tools/article-templates/tutorial-index.html) live under `tools/`, which the existing release packager excludes from public files.

The first planned article is **How to Automate Repetitive Typing in Windows Without Coding**. Its proposed path is `/tutorials/automate-repetitive-typing-windows/`. Keep the OMA Markdown export and its review records in private storage.

1. Review the draft, its claim IDs and revisions, and the mandatory qualifications. Check current claim eligibility in OMA. On Offisen 1.0.11.0 for Windows x64, supervise the exact fixed-checklist example in Notepad. Verify record, save, reset to the same blank and focused tab, and one replay with the safe sample text. Review the result before approving the article.
2. Once approved, copy the article template to `tutorials/<slug>/index.html`. Use the reviewed slug in both URL fields, the SEO title in the page title and Open Graph title, and the meta description in both description fields. Escape text for HTML, including quotation marks in attribute values. Use the reviewed display title for the H1 and convert only the **Article body** to HTML. Use headings, paragraphs, ordered lists, and `<pre><code>` for the sample. Keep each claim's exact wording and mandatory qualifications together. Link to the [User Guide](https://www.offisen.app/guide/) with `/guide/` and retain the template's Microsoft Store CTA.
3. With the first approved article, copy the index template to `tutorials/index.html` and replace `{{article_links}}` with a list item linking to the article. In the same change, link to `/tutorials/` from the homepage navigation and add both canonical URLs to `sitemap.xml`. For later articles, add each approved page to the existing index and sitemap.
4. Check for unresolved template fields and run `pwsh -File tools/check-site.ps1 -Root .`. Preview the article and index locally on desktop and a narrow viewport in both themes. Submit the completed article for website review before any release.

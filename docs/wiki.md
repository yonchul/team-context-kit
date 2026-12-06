# Domain wiki

An optional shared folder of reference knowledge: how the domain works, how the customer works, KPIs, standards, terms. People bring documents and links. The curators' assistants turn them into short linked pages, and every assistant on the team answers from those pages with sources. It follows Andrej Karpathy's [LLM Wiki](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f) idea.

The `ctx` command does not read documents or write pages. It keeps the folder structure, the curators' turns, the history and the checks.

> **Not yet verified in a pilot:** reading PDF and Office files with Copilot on a managed laptop, reading Confluence and Azure DevOps pages through MCP, and two curators working over OneDrive. Start with a small, uncritical set of documents.

## Create it

*Administrator.* Answer yes to the wiki question in `ctx init`, or run this in the folder of an existing team:

```sh
ctx wiki init
```

It asks for the curators and the page language, English by default. `--rules "..."` adds a rule for the curators' assistants. For SharePoint it prints the permissions to set: everyone reads `knowledge/`, curators get Contribute on it, and everyone gets Contribute on `knowledge/inbox/`. A wiki cannot have parts that some members do not see.

Members do nothing. Their assistant gets the wiki skills at the start of its next session.

## Choose curators

*Administrator.* Curators are the people who may change the wiki. Start with yourself and add others over time, for example a Business Analyst. Run `ctx team` and pick **Choose the wiki curators**, or:

```sh
ctx team --add-curator anna
```

Then set the SharePoint permission it prints. The last curator cannot be removed.

## Ask and submit

*Everyone.* Ask in chat, for example:

- "How does the customer calculate occupancy?" The assistant answers from the wiki with sources and says when the wiki has no answer. What it adds from its own knowledge is labeled "not from the wiki".
- "Add this file to the wiki" or "Add this Confluence page to the wiki". It goes to `knowledge/inbox/` with a short note for the curators.

Purchased standards can be licensed to one person. Corporate storage does not change that, so check before you share one.

## Add knowledge

*Curators.* Tell your assistant "Add this to the wiki" or "Process the wiki inbox". It:

1. reads the file with its own tools, or the page behind the link;
2. tells you the main points and what contradicts existing pages;
3. says when a document belongs elsewhere: an official document on its publisher's site, your company's documents in Confluence or your Azure DevOps wiki. The wiki then keeps the link. You decide;
4. starts a session, so that only one curator writes at a time;
5. writes the pages, with a source for every statement;
6. shows you the changes and publishes them after you approve.

Read the changes before you approve. The check proves that every statement has a source and that quotations match. It cannot prove that the source supports the sentence.

Wait until OneDrive shows **Up to date** before another curator starts.

## Links

| Mode | What is stored | When |
| --- | --- | --- |
| `compiled`, the default | The link, the page text as read, and wiki pages built from it | The team needs the knowledge every day |
| `link` | The link and a short description | The page changes often, or not everyone may see its text |

The assistant reads Confluence and Azure DevOps through an MCP server that your IT approved, with your own permissions. Without one, export the page to a file. When a page is stored as text, the whole team can read that text.

Ask "Check the wiki" every few weeks. The assistant finds linked pages that changed, replaced documents, and statements that drifted from their source.

## Commands

The assistant runs these.

| Command | What it does |
| --- | --- |
| `ctx wiki` | Shows the curators, who is working now and what waits in the inbox. |
| `ctx wiki check` | Reports statements without a source, changed quotations, broken links, replaced and partly read sources. |
| `ctx wiki start` | Starts a curator's session. `--take-over` replaces a session older than eight hours, or your own from another computer. |
| `ctx wiki finish` | Checks, shows this session's changes and, after approval, updates the index and the log and closes the session. Errors stop it. |
| `ctx wiki cancel` | Drops this session's changes to pages and sources. A copy stays in the history on this computer. |

## Files

```text
knowledge/
  inbox/                       submitted files and notes
  originals/                   processed files, unchanged
  sources/SRC-.../source.md    the text as read, with its origin
  wiki/                        index, overview, glossary, conflicts, log and the pages
```

Each curator's computer keeps the history of `sources/` and `wiki/` outside the synced folder. To recover an older file, use that computer or the SharePoint version history.

## Remove a document

When a customer asks to delete their material, a curator asks the assistant to remove the source, its original and every statement that cites it, then finishes the session. Older copies remain in the SharePoint version history and recycle bin, and in `wiki.git` in the kit's device folder on each curator's computer (`~/.team-context-kit/<team>/<handle>/`). Delete them there too. `ctx wiki start` creates a new history.

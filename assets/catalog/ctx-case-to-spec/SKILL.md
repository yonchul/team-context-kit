---
name: ctx-case-to-spec
description: 'Turn a manual test case into an automated test skeleton in the framework the team uses, with clear arrange/act/assert steps, stable selectors and no fixed waits. Use when automating an agreed test case.'
---

# Turn a test case into an automated test

1. Read the test case and the story it covers (`ctx search`). Read, read-only, the existing tests in the linked repository (`ctx workspace-path`, `repos`) to learn the framework, folder layout, naming, fixtures, page objects or helpers, and how test data is created.
2. Choose the lowest level that proves the case (ctx-automation-candidates).
3. Write the skeleton following the repository's conventions:
   - one behaviour per test, named after the expected behaviour;
   - arrange, act, assert, with test data created by the test or a fixture, never shared mutable state;
   - stable selectors (test IDs or roles), not CSS paths or text that will be translated;
   - wait for conditions (a response, an element state), never a fixed delay;
   - assertions on what the user or the contract observes.
4. Mark everything you inferred (helper names, selectors) with a TODO for the engineer to confirm.

## Output

The test code as a proposal in the chat, with the target path in the repository, the case and acceptance criterion it covers, and the TODO list.

You do not write into the code repository from the context zone. The owner, or an agent working in that repository, adds the file and runs it.

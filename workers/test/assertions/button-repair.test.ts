import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { runAssertions } from '../../src/assertions/engine';
import { collectSelectorContext } from '../../src/assertions/selector-suggestions';

async function main() {
  const browser = await chromium.launch();
  const dir = await mkdtemp(join(tmpdir(), 'verfix-repair-'));
  try {
    const page = await browser.newPage();
    const selector = 'role=button[name="Confirm"]';
    const renamed = '<button onclick="this.remove()">Confirm &amp; advance</button>';
    await page.setContent(renamed);
    const [failure] = await runAssertions(page, [{ type: 'selector_visible', selector }], [], [], dir, 'rename');
    assert.equal(failure.passed, false);
    assert.equal(failure.failure_type, 'selector_not_found');
    assert.equal(failure.details?.selector, selector);
    const proposal = failure.details?.repair_proposal as any;
    assert.equal(proposal.original, selector);
    assert.equal(proposal.proposed, 'role=button[name="Confirm & advance"]');
    assert.equal(proposal.review_required, true);
    assert.equal(proposal.replayed, false);
    assert.equal(await page.locator(proposal.proposed).count(), 1);

    for (const html of [
      renamed + renamed,
      renamed + '<button>Confirm cancellation</button>',
      renamed + '<button hidden>Confirm</button>',
      renamed + '<i id="filler"></i>'.repeat(155) + renamed,
      '<a href="/">Confirm &amp; advance</a>',
      '<button disabled>Confirm &amp; advance</button>',
      '<button aria-label="Remove">Confirm &amp; advance</button>',
      '<button>Confirm "] &gt;&gt; text=unsafe</button>',
      '<button>Confirm</button>',
    ]) {
      await page.setContent(html);
      const context = await collectSelectorContext(page, selector, true);
      assert.ok(context?.dom_snippet);
      assert.equal(context.repair_proposal, undefined, html);
      assert.deepEqual(context.suggestions, []);
    }
  } finally {
    await browser.close();
    await rm(dir, { recursive: true, force: true });
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });

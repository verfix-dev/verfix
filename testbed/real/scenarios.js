// The wiki itself is unmodified. Seed separate notes so cases can run alone.
const click = selector => ({ action: 'click', selector });
const fill = (selector, value) => ({ action: 'type', selector, value });
const visible = selector => ({ type: 'selector_visible', selector, timeout: 3000 });
const text = (selector, value) => ({ type: 'text_visible', selector, value, timeout: 3000 });
const body = value => ({ ...fill('textarea', value), frame: 'iframe' });
const note = title => '[data-tiddler-title="' + title + '"]';
const edit = title => click(note(title) + ' [title="Edit this tiddler"]');
const save = click('[title="Confirm changes to this tiddler"]');
const search = query => fill('input[type=search]', query);
const newNote = title => [click('[aria-label="new tiddler"]'), fill('input.tc-titlebar', title)];
const seed = 'Orchid garden';
const article = title => note(title) + ' .tc-tiddler-body';

module.exports = {
  home: { steps: [], assertions: [visible('input[type=search]'), visible('[aria-label="new tiddler"]')] },
  create: {
    title: 'NewMemo', after: 'Crème brûlée 東京',
    steps: [...newNote('NewMemo'), body('Crème brûlée 東京'), save],
    assertions: [text(article('NewMemo'), 'Crème brûlée 東京')],
  },
  edit: {
    title: 'EditMemo', seed, after: 'Revised budget',
    steps: [edit('EditMemo'), body('Revised budget'), save],
    assertions: [text(article('EditMemo'), 'Revised budget')],
  },
  "discard-edit": {
    title: "DiscardMemo", seed, after: seed, probe: true,
    steps: [edit("DiscardMemo"), body("Unsaved change"), click('[title="Discard changes to this tiddler"]')],
    assertions: [text(article("DiscardMemo"), seed),
      { type: "selector_count", selector: ".tc-tiddler-edit-frame", count: 0 }],
  },
  tag: {
    title: 'TagMemo', seed, after: seed, tag: 'review',
    steps: [edit('TagMemo'), fill('input[placeholder="tag name"]', 'review'),
      { action: 'press', key: 'Enter', selector: 'input[placeholder="tag name"]' }, save],
    assertions: [text(note('TagMemo') + ' .tc-tag-label', 'review')],
  },
  search: {
    title: 'SearchMemo', seed, after: seed,
    steps: [search('SearchMemo')], assertions: [text('.tc-search-results', 'SearchMemo')],
  },
  'ambiguous-search': {
    failure: 'assertion_failed',
    title: 'FindMemo', seed, after: seed,
    steps: [search('FindMemo')], assertions: [visible('.tc-search-results a[href="#FindMemo"]')],
  },
  'body-search': {
    title: 'BodyMemo', seed, after: seed,
    steps: [search('Orchid')], assertions: [visible('.tc-search-results a[href="#BodyMemo"]')],
  },
  'no-results': {
    steps: [search('absentZXY987'), { action: 'wait_for_selector', selector: '.tc-search-results' }],
    assertions: [{ type: 'selector_count', selector: '.tc-search-results a.tc-tiddlylink', count: 0 }],
  },
  'wrong-body': {
    title: 'ControlMemo', seed, after: seed, failure: 'text_mismatch',
    steps: [], assertions: [text(article('ControlMemo'), 'A fictitious value')],
  },
  'delete-confirm': {
    title: 'DeleteMemo', seed, after: null, probe: true,
    steps: [edit('DeleteMemo'), click('[title="Delete this tiddler"]')],
    assertions: [{ type: 'selector_count', selector: '.tc-tiddler-edit-frame', count: 0 }],
  },
  'missing-flow': { config: '{"flows":[]}', error: 'flow_not_found' },
  'invalid-json': { config: '{', error: 'config_validation_failed' },
};

// Optional exploration inputs, separate from the default regression suite.
if (process.env.VERFIX_SEARCH_PROBE) {
  const variants = { accent: 'café', unicode: '東京旅行', punctuation: 'lake-view', numeric: '20261227' };
  const variant = process.env.VERFIX_SEARCH_PROBE;
  if (!Object.hasOwn(variants, variant)) throw new Error('Unknown search probe');
  const query = variants[variant];
  module.exports['search-' + variant] = {
    title: 'DailyMemo', seed: query, after: query,
    steps: [search(query)], assertions: [visible('.tc-search-results a[href="#DailyMemo"]')],
  };
}

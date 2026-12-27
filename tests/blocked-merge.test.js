// Temporary: fails on purpose to confirm GitHub blocks the merge. Never merge this.
require('node:test')('fails on purpose', () => { throw new Error('expected failure'); });

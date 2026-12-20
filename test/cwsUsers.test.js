const assert = require("node:assert/strict");
const parseUserCount = require("../scripts/parse-cws-users");

assert.equal(
  parseUserCount(
    '<a>2 ratings</a><div><span class="MH16jb">499</span><span class="OPaHCf">users</span></div>',
  ),
  499,
);
assert.equal(parseUserCount("<span>1,234</span> \n <span>users</span>"), 1234);
assert.equal(parseUserCount("1&#44;234&nbsp;users"), 1234);
assert.equal(parseUserCount('{"userCount":484}'), 484);
assert.throws(
  () => parseUserCount("<span>2</span><span>ratings</span>"),
  /Could not find/,
);

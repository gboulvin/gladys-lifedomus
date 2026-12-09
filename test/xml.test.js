import { test } from 'node:test';
import assert from 'node:assert/strict';
import { descendants, escapeXml, find, parseXml, text } from '../src/xml.js';

test('parseXml drops namespaces, decodes entities and reads CDATA', () => {
  const root = parseXml(
    '<?xml version="1.0"?><a:Envelope xmlns:a="x"><a:Body><return>R&amp;D &#233; &lt;</return><return><![CDATA[<raw>]]></return><empty/></a:Body></a:Envelope>',
  );
  const returns = descendants(root, 'return');
  assert.equal(returns.length, 2);
  assert.equal(returns[0].text, 'R&D é <');
  assert.equal(returns[1].text, '<raw>');
  assert.ok(find(root, 'Envelope/Body/empty'));
  assert.equal(text(root, 'Envelope/Body/nothing'), '');
});

test('parseXml refuses a malformed document', () => {
  assert.throws(() => parseXml('<a><b></a>'));
  assert.throws(() => parseXml('<a>'));
});

test('escapeXml escapes the markup characters', () => {
  assert.equal(escapeXml('a<b>&c'), 'a&lt;b&gt;&amp;c');
});

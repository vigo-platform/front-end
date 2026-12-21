import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PagedQuery, pageRange } from '../src/shared/pagination/paged-query.ts'

const result = (page, totalPages = 4) => ({ page, totalPages, content: [`row-${page}`] })
const deferred = () => { let resolve, reject; const promise = new Promise((ok, fail) => { resolve = ok; reject = fail }); return { promise, resolve, reject } }
const tick = () => Promise.resolve()

test('a pending navigation retains the committed page and swaps data and page together', async () => {
  const next = deferred()
  const query = new PagedQuery(page => page === 0 ? Promise.resolve(result(0)) : next.promise)
  await query.goTo(0)
  const request = query.goTo(1)
  assert.equal(query.getSnapshot().data.page, 0)
  assert.deepEqual(query.getSnapshot().data.content, ['row-0'])
  assert.equal(query.getSnapshot().pendingPage, 1)
  assert.equal(query.getSnapshot().loading, true)
  next.resolve(result(1)); await request
  assert.equal(query.getSnapshot().data.page, 1)
  assert.deepEqual(query.getSnapshot().data.content, ['row-1'])
  assert.equal(query.getSnapshot().loading, false)
  assert.equal(query.getSnapshot().pendingPage, null)
})

test('visited pages return immediately from the query-local cache; refresh invalidates every page', async () => {
  const calls = []
  const query = new PagedQuery(async page => { calls.push(page); return result(page) })
  await query.goTo(0); await query.goTo(1); await query.goTo(0); await query.goTo(1)
  assert.deepEqual(calls, [0, 1])
  await query.refresh(); await query.goTo(0)
  assert.deepEqual(calls, [0, 1, 1, 0])
  const newFilter = new PagedQuery(async page => { calls.push(page); return result(page) })
  await newFilter.goTo(0)
  assert.deepEqual(calls, [0, 1, 1, 0, 0])
})

test('failure retains current rows, reports failed target, and retry requests only that page', async () => {
  const calls = []; let fail = true
  const query = new PagedQuery(async page => { calls.push(page); if (page === 1 && fail) throw new Error('offline'); return result(page) })
  await query.goTo(0); await query.goTo(1)
  assert.equal(query.getSnapshot().data.page, 0)
  assert.equal(query.getSnapshot().error.message, 'offline')
  assert.equal(query.getSnapshot().failedPage, 1)
  fail = false; await query.retry()
  assert.equal(query.getSnapshot().data.page, 1)
  await query.goTo(0)
  assert.deepEqual(calls, [0, 1, 1])
})

test('superseded responses cannot overwrite current data or populate the cache', async () => {
  const old = deferred(); let signal; const calls = []
  const query = new PagedQuery(async (page, requestSignal) => {
    calls.push(page)
    if (page === 1 && calls.filter(n => n === 1).length === 1) { signal = requestSignal; return old.promise }
    return result(page)
  })
  await query.goTo(0)
  const stale = query.goTo(1); await tick(); await query.goTo(2)
  assert.equal(signal.aborted, true)
  old.resolve(result(1)); await stale
  assert.equal(query.getSnapshot().data.page, 2)
  await query.goTo(1)
  assert.deepEqual(calls, [0, 1, 2, 1])
})

test('duplicate requests and out-of-range navigation are ignored', async () => {
  const pending = deferred(); let calls = 0
  const query = new PagedQuery(async page => { calls++; return page === 0 ? result(0) : pending.promise })
  await query.goTo(0)
  const request = query.goTo(1); await tick(); await query.goTo(1); await query.goTo(5)
  assert.equal(calls, 2)
  pending.resolve(result(1)); await request
})

test('when a mutation removes the last page, refresh falls back to the last available page', async () => {
  let total = 3; const calls = []
  const query = new PagedQuery(async page => { calls.push(page); return { page, total_pages: total, content: [] } })
  await query.goTo(0); await query.goTo(2)
  total = 2; await query.refresh()
  assert.equal(query.getSnapshot().data.page, 1)
  assert.deepEqual(calls, [0, 2, 2, 1])
})

test('cancelled initialization does not send an unnecessary request', async () => {
  let calls = 0
  const query = new PagedQuery(async page => { calls++; return result(page) })
  const first = query.goTo(0); query.cancel(); const second = query.goTo(0)
  await Promise.all([first, second]); assert.equal(calls, 1)
})

test('a surprising backend page index is treated as an error, not committed', async () => {
  const query = new PagedQuery(async page => page === 0 ? result(0) : result(2))
  await query.goTo(0); await query.goTo(1)
  assert.equal(query.getSnapshot().data.page, 0)
  assert.match(query.getSnapshot().error.message, /Unexpected page/)
})

test('a changed server total invalidates previously cached pages', async () => {
  let total = 4; const calls = []
  const query = new PagedQuery(async page => { calls.push(page); return result(page, total) })
  await query.goTo(0); total = 3; await query.goTo(1); await query.goTo(0)
  assert.deepEqual(calls, [0, 1, 0])
})

test('range uses committed server metadata and actual rows, including a partial final page', () => {
  assert.deepEqual(pageRange({ page: 2, size: 20, totalPages: 3, totalElements: 43, content: [1, 2, 3] }), { from: 41, to: 43, total: 43 })
  assert.deepEqual(pageRange({ page: 1, size: 2, total_pages: 3, total_elements: 5, items: [1, 2] }), { from: 3, to: 4, total: 5 })
  assert.equal(pageRange({ page: 0, size: 20, totalPages: 0, totalElements: 0, content: [] }), undefined)
  assert.equal(pageRange({ page: 0, totalPages: 2, content: [1] }), undefined)
})

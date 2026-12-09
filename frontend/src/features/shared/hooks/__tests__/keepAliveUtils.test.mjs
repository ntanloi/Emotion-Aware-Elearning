import test from 'node:test'
import assert from 'node:assert/strict'
import { KEEP_ALIVE_DEFAULTS, shouldPingKeepAlive } from '../keepAliveUtils.js'

const MIN = 60 * 1000

test('keepAlive: pings immediately on initial mount when visible', () => {
  const now = 1_000_000
  assert.equal(
    shouldPingKeepAlive({
      now,
      lastActiveAt: now,
      lastPingAt: 0,
      isVisible: true,
      isVideoPlaying: false,
      force: true,
    }),
    true,
  )
})

test('keepAlive: throttles repeat pings within 8-minute cooldown', () => {
  const t0 = 1_000_000
  assert.equal(
    shouldPingKeepAlive({
      now: t0 + 7 * MIN,
      lastActiveAt: t0 + 6 * MIN,
      lastPingAt: t0,
      isVisible: true,
      isVideoPlaying: false,
    }),
    false,
  )
  assert.equal(
    shouldPingKeepAlive({
      now: t0 + KEEP_ALIVE_DEFAULTS.pingCooldownMs,
      lastActiveAt: t0 + 7 * MIN,
      lastPingAt: t0,
      isVisible: true,
      isVideoPlaying: false,
    }),
    true,
  )
})

test('keepAlive: stops pinging when user is idle > 12 min and no video playing', () => {
  const t0 = 10_000_000
  assert.equal(
    shouldPingKeepAlive({
      now: t0 + 13 * MIN,
      lastActiveAt: t0,
      lastPingAt: t0,
      isVisible: true,
      isVideoPlaying: false,
    }),
    false,
  )
})

test('keepAlive: continues pinging while video is playing even without mouse input', () => {
  const t0 = 10_000_000
  assert.equal(
    shouldPingKeepAlive({
      now: t0 + 13 * MIN,
      lastActiveAt: t0,
      lastPingAt: t0,
      isVisible: true,
      isVideoPlaying: true,
    }),
    true,
  )
})

test('keepAlive: stops pinging when tab is hidden and not playing video', () => {
  const now = 10_000_000
  assert.equal(
    shouldPingKeepAlive({
      now,
      lastActiveAt: now,
      lastPingAt: 0,
      isVisible: false,
      isVideoPlaying: false,
    }),
    false,
  )
})

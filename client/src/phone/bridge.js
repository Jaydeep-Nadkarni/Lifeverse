import { useEffect, useRef } from 'react';
import { ApiError } from '../lib/api.js';

// The Android app shows this same website and adds what only a phone can do. It offers
// `window.lifeverseApp`, and app/lib/web/web_bridge.dart is the other end. In a browser none of
// this exists.
export const inApp = () => Boolean(window.lifeverseApp);

let port = null;
let lastId = 0;
const waiting = new Map();
const listeners = new Map();
const backSteps = [];

function receive({ data: text }) {
  const { id, event, data, error } = JSON.parse(text);
  if (event) {
    listeners.get(event)?.forEach((listener) => listener(data));
    return;
  }
  const answer = waiting.get(id);
  waiting.delete(id);
  if (error) answer?.reject(new ApiError(error.code, error.message));
  else answer?.resolve(data);
}

function connect() {
  if (port === window.lifeverseApp) return;
  port = window.lifeverseApp;
  port.onmessage = receive;
}

// Resolves with the app's answer. Every failure becomes an ApiError with a message fit to show.
export function callApp(name, input) {
  connect();
  lastId += 1;
  const id = lastId;
  return new Promise((resolve, reject) => {
    waiting.set(id, { resolve, reject });
    port.postMessage(JSON.stringify({ id, name, input }));
  });
}

// Events: session, connection, notice, space, fresh, open, back. Returns how to stop listening.
export function onApp(event, listener) {
  if (!listeners.has(event)) listeners.set(event, new Set());
  listeners.get(event).add(listener);
  return () => listeners.get(event).delete(listener);
}

// While `active`, the phone's back button does `step` instead of leaving the page.
export function useBackStep(active, step) {
  const latest = useRef(step);
  useEffect(() => {
    latest.current = step;
  }, [step]);
  useEffect(() => {
    if (!active) return undefined;
    const entry = () => latest.current();
    backSteps.push(entry);
    return () => {
      backSteps.splice(backSteps.indexOf(entry), 1);
    };
  }, [active]);
}

// Whether there was something to close.
export function takeBackStep() {
  const step = backSteps.at(-1);
  step?.();
  return Boolean(step);
}

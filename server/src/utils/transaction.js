import mongoose from 'mongoose';
import { AsyncLocalStorage } from 'node:async_hooks';

mongoose.set('transactionAsyncLocalStorage', true);
const callbacks = new AsyncLocalStorage();

export async function transaction(operation) {
  if (callbacks.getStore()) return operation();
  const { value, events } = await mongoose.connection.transaction(async () => {
    const events = [];
    const value = await callbacks.run(events, operation);
    return { value, events };
  });
  for (const emit of events) emit();
  return value;
}

export function afterCommit(emit) {
  const events = callbacks.getStore();
  if (events) events.push(emit);
  else emit();
}

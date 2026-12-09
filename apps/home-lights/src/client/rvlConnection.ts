import { connectToSetup } from 'rvl-setup/client';

let setupConnected = false;

// Once in the page's life: a state arrives after every request, and each
// call to Setup's connect opens another socket that retries by itself
export function connectToRvlSetupOnce(): void {
  if (!setupConnected) {
    setupConnected = true;
    connectToSetup();
  }
}

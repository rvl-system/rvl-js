export { init } from './rvl.ts';
export { on } from './events.ts';
export {
  createColorCycleAnimation,
  createEmptyAnimation,
  createMovingAnimation,
  createPulsingAnimation,
  createRainbowAnimation,
  createSolidColorAnimation,
} from './parametric.ts';
export { setAnimationParameters, setOff } from './protocols/animation.ts';
export {
  configureNode,
  getNodes,
  identifyNode,
} from './protocols/configuration.ts';
export { getDeviceId, isConnected } from './protocols/identity.ts';
export { getNetworkInterface } from './transport.ts';
export { getDefaultInterface, getAvailableInterfaces } from './net.ts';

export {
  type AnimationLayer,
  type AnimationParameters,
  type NodeStatus,
} from './types.ts';

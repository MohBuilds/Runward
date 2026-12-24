import { requireOptionalNativeModule } from "expo";

// Android only; null elsewhere, and recordings are then saved without a step count.
export default requireOptionalNativeModule("StepCounter");

// STM32 DBGMCU_IDCODE.DEV_ID → product series, used only for local target auto-identification.
// The factual lookup was generated from STM32CubeProgrammer 2.24.0 Data_Base
// (STM32_Prog_DB_0x*.xml). The plugin does not read or require CubeProgrammer at runtime.
export const STM32_SERIES_BY_DEV_ID = Object.freeze({
  '0x122': 'STM32WL3R',
  '0x1E': 'STM32WB07',
  '0x27': 'STM32WL3',
  '0x28': 'STM32WB05',
  '0x32': 'STM32WB09',
  '0x410': 'STM32F1',
  '0x411': 'STM32F2',
  '0x412': 'STM32F1',
  '0x413': 'STM32F4',
  '0x414': 'STM32F1',
  '0x415': 'STM32L4',
  '0x416': 'STM32L1',
  '0x417': 'STM32L0',
  '0x418': 'STM32F1',
  '0x419': 'STM32F4',
  '0x420': 'STM32F1',
  '0x421': 'STM32F4',
  '0x422': 'STM32F3',
  '0x423': 'STM32F4',
  '0x425': 'STM32L0',
  '0x427': 'STM32L1',
  '0x428': 'STM32F1',
  '0x429': 'STM32L1',
  '0x42A': 'STM32U3',
  '0x42B': 'STM32U3',
  '0x42C': 'STM32U3',
  '0x42D': 'STM32U3',
  '0x430': 'STM32F1',
  '0x431': 'STM32F4',
  '0x432': 'STM32F3',
  '0x433': 'STM32F4',
  '0x434': 'STM32F4',
  '0x435': 'STM32L4',
  '0x436': 'STM32L1',
  '0x437': 'STM32L1',
  '0x438': 'STM32F3',
  '0x439': 'STM32F3',
  '0x440': 'STM32F0',
  '0x441': 'STM32F4',
  '0x442': 'STM32F0',
  '0x443': 'STM32C0',
  '0x444': 'STM32F0',
  '0x445': 'STM32F0',
  '0x446': 'STM32F3',
  '0x447': 'STM32L0',
  '0x448': 'STM32F0',
  '0x449': 'STM32F7',
  '0x44A': 'STM32G5',
  '0x44B': 'STM32G5',
  '0x44C': 'STM32C0',
  '0x44D': 'STM32C0',
  '0x44E': 'STM32C5',
  '0x44F': 'STM32C5',
  '0x450': 'STM32H7',
  '0x451': 'STM32F7',
  '0x452': 'STM32F7',
  '0x453': 'STM32C0',
  '0x454': 'STM32U3',
  '0x455': 'STM32U5',
  '0x456': 'STM32G0',
  '0x457': 'STM32L0',
  '0x458': 'STM32F4',
  '0x459': 'STM32U0',
  '0x45A': 'STM32C5',
  '0x45C': 'STM32C5',
  '0x45E': 'STM32C5',
  '0x460': 'STM32G0',
  '0x461': 'STM32L4',
  '0x462': 'STM32L4',
  '0x463': 'STM32F4',
  '0x464': 'STM32L4',
  '0x466': 'STM32G0',
  '0x467': 'STM32G0',
  '0x468': 'STM32G4',
  '0x469': 'STM32G4',
  '0x470': 'STM32L4',
  '0x471': 'STM32L4',
  '0x472': 'STM32L5',
  '0x474': 'STM32H5',
  '0x476': 'STM32U5',
  '0x478': 'STM32H5',
  '0x479': 'STM32G4',
  '0x47A': 'STM32H5',
  '0x47B': 'STM32H7',
  '0x47C': 'STM32H5',
  '0x480': 'STM32H7',
  '0x481': 'STM32U5',
  '0x482': 'STM32U5',
  '0x483': 'STM32H7',
  '0x484': 'STM32H5',
  '0x485': 'STM32H7',
  '0x486': 'STM32N6',
  '0x489': 'STM32U0',
  '0x492': 'STM32WBA',
  '0x493': 'STM32C0',
  '0x494': 'STM32WB',
  '0x495': 'STM32WB',
  '0x497': 'STM32WL',
  '0x499': 'STM32V8',
  '0x49A': 'STM32WL4',
  '0x4B0': 'STM32WBA',
  '0x4B2': 'STM32WBA',
  '0x500': 'STM32MP',
  '0x501': 'STM32MP',
  '0x503': 'STM32MP',
  '0x505': 'STM32MP',
});

// Only families with one unambiguous, installed-OpenOCD-supported target script are auto-selected.
// L0/L1/H7 have multiple bank/core variants and H5/G5/C5/N6 etc. are not provided by OpenOCD 0.12;
// those stay manual instead of risking a wrong flash map.
export const OPENOCD_TARGET_BY_SERIES = Object.freeze({
  'STM32C0': 'stm32c0x',
  'STM32F0': 'stm32f0x',
  'STM32F1': 'stm32f1x',
  'STM32F2': 'stm32f2x',
  'STM32F3': 'stm32f3x',
  'STM32F4': 'stm32f4x',
  'STM32F7': 'stm32f7x',
  'STM32G0': 'stm32g0x',
  'STM32G4': 'stm32g4x',
  'STM32L4': 'stm32l4x',
  'STM32L5': 'stm32l5x',
  'STM32U0': 'stm32u0x',
  'STM32U3': 'stm32u3x',
  'STM32U5': 'stm32u5x',
  'STM32WB': 'stm32wbx',
  'STM32WBA': 'stm32wbax',
  'STM32WL': 'stm32wlx',
});

const CORTEX_PART = Object.freeze({
  0xc20: "Cortex-M0", 0xc60: "Cortex-M0+", 0xc21: "Cortex-M1", 0xc23: "Cortex-M3", 0xc24: "Cortex-M4", 0xc27: "Cortex-M7",
  0xd11: "Cortex-M23", 0xd12: "Cortex-M33", 0xd13: "Cortex-M35P", 0xd14: "Cortex-M55", 0xd15: "Cortex-M85",
});

export function describeCpuid(cpuid) {
  if (!Number.isInteger(cpuid) || cpuid < 0) return null;
  const implementer = (cpuid >>> 24) & 0xff;
  const part = (cpuid >>> 4) & 0xfff;
  return {
    implementer,
    part,
    arm: implementer === 0x41,
    name: CORTEX_PART[part] || (implementer === 0x41 ? `ARM part 0x${part.toString(16)}` : `non-ARM part 0x${part.toString(16)}`),
  };
}

export function targetForDeviceId(idcode) {
  if (!Number.isInteger(idcode) || idcode < 0) return { recognized: false, targetId: null, reason: "NO_DEBUG_ID" };
  const devId = idcode & 0xfff;
  const key = `0x${devId.toString(16).toUpperCase()}`;
  const series = STM32_SERIES_BY_DEV_ID[key] || null;
  if (!series) return { recognized: false, devId, series: null, targetId: null, reason: "UNKNOWN_STM32_DEVICE" };
  const targetId = OPENOCD_TARGET_BY_SERIES[series] || null;
  return { recognized: true, devId, series, targetId, reason: targetId ? "OK" : "NO_UNAMBIGUOUS_OPENOCD_TARGET" };
}

/**
 * Classify a generic Cortex-M attach reading. Never guesses from a partial or
 * non-ARM identity; callers fall back to an explicit target script.
 */
export function identifyStm32Target(reading, availableTargetIds = null) {
  const cpuid = reading?.cpuid;
  const idcode = reading?.idcode;
  const cpu = describeCpuid(cpuid);
  if (!cpu || !cpu.arm) {
    return { recognized: false, supported: false, cpuid: Number.isInteger(cpuid) ? cpuid : null, idcode: Number.isInteger(idcode) ? idcode : null, cpu, series: null, targetId: null, reason: "NOT_ARM_CORTEX_M" };
  }
  const hit = targetForDeviceId(idcode);
  const base = { recognized: hit.recognized, cpuid, cpu, idcode: Number.isInteger(idcode) ? idcode : null, devId: hit.devId ?? null, series: hit.series };
  if (!hit.recognized) {
    return {
      ...base,
      supported: false,
      targetId: null,
      reason: hit.reason === "NO_DEBUG_ID" ? "NO_DEBUG_ID" : "UNKNOWN_STM32_DEVICE",
    };
  }
  if (!hit.targetId) return { ...base, supported: false, targetId: null, reason: "NO_UNAMBIGUOUS_OPENOCD_TARGET" };
  const available = availableTargetIds instanceof Set ? availableTargetIds : Array.isArray(availableTargetIds) ? new Set(availableTargetIds) : null;
  if (available && !available.has(hit.targetId)) {
    return { ...base, supported: false, targetId: null, intendedTargetId: hit.targetId, reason: "SCRIPT_NOT_INSTALLED" };
  }
  return { ...base, supported: true, targetId: hit.targetId, reason: "OK" };
}

import { presetStructuredData, resolveBizPreset } from "./biz-presets";

const vet = resolveBizPreset("vet");

export const CLINIC_NAME = vet.name;
export const CLINIC_HOURS = vet.hoursText;
export const CLINIC_SERVICES = vet.servicesText;
export const CLINIC_PARKING = vet.parking;
export const CLINIC_AREA = vet.area;
export const CLINIC_FAQS = vet.faqs;

export function clinicStructuredData() {
  return presetStructuredData(vet);
}

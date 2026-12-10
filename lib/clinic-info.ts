export const CLINIC_NAME = "대전 서구 둔산 본원 온다름 동물병원";
export const CLINIC_HOURS = "평일 09:30~19:00, 토요일 09:30~16:00, 점심시간 13:00~14:00, 일요일·공휴일 휴무";
export const CLINIC_SERVICES = "백신 접종, 중성화 수술, 건강검진, 노령견 케어, 치과/스케일링";
export const CLINIC_PARKING = "건물 주차가 가능합니다.";
export const CLINIC_AREA = "대전광역시 서구 둔산";

export const CLINIC_FAQS = [
  { question: "운영시간과 점심시간은 어떻게 되나요?", answer: "평일 09:30~19:00, 토요일 09:30~16:00입니다. 점심시간은 13:00~14:00이며, 일요일과 공휴일은 휴무입니다." },
  { question: "주차가 가능한가요?", answer: "네. 병원 건물 주차를 이용하실 수 있습니다." },
  { question: "예약은 어떻게 하나요?", answer: "홈 화면의 24시간 AI 실장에게 희망 날짜를 말씀해 주시면 비어 있는 진료 시간을 안내하고 접수를 도와드립니다." },
  { question: "노령견 검진은 무엇을 안내하나요?", answer: "노령견 케어와 건강검진은 나이와 컨디션에 맞춰 원장님 진료에서 항목을 정합니다. 채팅에서는 일정 예약만 도와드립니다." },
  { question: "야간이나 응급이면 어떻게 하나요?", answer: "일요일·공휴일과 진료시간 밖에는 정규 진료를 하지 않습니다. 급한 증상은 지체하지 마시고 가까운 응급 동물병원으로 이동해 주세요. 이 안내와 AI 상담은 응급 처치를 대신하지 않습니다." },
] as const;

export function clinicStructuredData() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["VeterinaryCare", "LocalBusiness"],
        name: CLINIC_NAME,
        address: {
          "@type": "PostalAddress",
          addressLocality: "대전광역시 서구",
          streetAddress: "둔산 본원",
          addressCountry: "KR",
        },
        openingHoursSpecification: [
          { "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], opens: "09:30", closes: "19:00" },
          { "@type": "OpeningHoursSpecification", dayOfWeek: "Saturday", opens: "09:30", closes: "16:00" },
        ],
        description: `${CLINIC_HOURS}. ${CLINIC_SERVICES}. ${CLINIC_PARKING}`,
      },
      {
        "@type": "FAQPage",
        mainEntity: CLINIC_FAQS.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: { "@type": "Answer", text: item.answer },
        })),
      },
    ],
  };
}

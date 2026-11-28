import { EMPTY_FIELD } from "./constants";
import { addDays, formatPreferredDay, startOfDay } from "./format";
import type { ChatMessage, Consultation } from "./types";

function hoursAgo(now: Date, hours: number): string {
  return new Date(now.getTime() - hours * 60 * 60 * 1000).toISOString();
}

function message(id: string, role: ChatMessage["role"], content: string, createdAt: string): ChatMessage {
  return { id, role, content, createdAt };
}

export function createSeedConsultations(now = new Date()): Consultation[] {
  const today = startOfDay(now);
  const inDays = (days: number) => formatPreferredDay(addDays(today, days));

  const firstAt = hoursAgo(now, 2);
  const secondAt = hoursAgo(now, 5);
  const thirdAt = hoursAgo(now, 1);
  const fourthAt = hoursAgo(now, 26);
  const fifthAt = hoursAgo(now, 8);

  return [
    {
      id: "seed-1",
      createdAt: firstAt,
      guardianName: "김서연",
      petName: "콩이",
      petBreed: "말티즈",
      inquirySummary: "2살 말티즈 콩이 종합백신 2차 접종 가능일과 컨디션 확인 문의",
      preferredDate: inDays(3),
      status: "대기",
      source: "seed",
      awaiting: null,
      memo: "접종 수첩 지참. 컨디션 좋으면 2차 진행.",
      messages: [
        message("seed-1-user", "user", "말티즈 콩이 종합백신 2차 접종 가능한 날 알려 주세요.", firstAt),
        message(
          "seed-1-bot",
          "assistant",
          "2차 접종은 이전 접종일에서 2–3주가 지난 뒤, 컨디션이 좋을 때 진행합니다. 희망일을 대기 목록에 올려 두었습니다.",
          firstAt,
        ),
      ],
    },
    {
      id: "seed-2",
      createdAt: secondAt,
      guardianName: "박준호",
      petName: "나비",
      petBreed: "코리안숏헤어",
      inquirySummary: "8개월 코리안숏헤어 나비 중성화 수술 전 검사와 금식 안내 요청",
      preferredDate: inDays(5),
      status: "예약완료",
      source: "seed",
      awaiting: null,
      memo: "수술 전 8시간 금식 안내 완료.",
      messages: [
        message("seed-2-user", "user", "고양이 나비 중성화 수술 전에 무엇을 준비하면 될까요?", secondAt),
        message(
          "seed-2-bot",
          "assistant",
          "수술 전 혈액검사로 마취 가능 여부를 확인하고, 안내드린 시간만큼 금식해 오시면 됩니다. 예약은 확정된 상태입니다.",
          secondAt,
        ),
      ],
    },
    {
      id: "seed-3",
      createdAt: thirdAt,
      guardianName: "이하늘",
      petName: "초코",
      petBreed: "토이푸들",
      inquirySummary: "5살 토이푸들 초코 토요일 오전 건강검진 예약 문의",
      preferredDate: `${inDays(7)} 오전`,
      status: "상담중",
      source: "seed",
      awaiting: null,
      memo: "토요일 오전 검진. 금식 여부 다시 확인.",
      messages: [
        message("seed-3-user", "user", "토이푸들 초코 건강검진을 토요일 오전에 받을 수 있을까요?", thirdAt),
        message(
          "seed-3-bot",
          "assistant",
          "기본 문진과 혈액검사 중심으로 안내드렸고, 토요일 오전 희망으로 상담을 이어 가고 있습니다.",
          thirdAt,
        ),
      ],
    },
    {
      id: "seed-4",
      createdAt: fourthAt,
      guardianName: "최민재",
      petName: "루이",
      petBreed: "골든리트리버",
      inquirySummary: "1살 골든리트리버 루이 광견병 예방접종과 항체가 검사 문의",
      preferredDate: EMPTY_FIELD,
      status: "대기",
      source: "seed",
      awaiting: "date",
      memo: "희망일 미정. 전화로 일정 한 번 더 확인.",
      messages: [
        message("seed-4-user", "user", "골든리트리버 루이 광견병 접종하고 항체가 검사도 같이 되나요?", fourthAt),
        message(
          "seed-4-bot",
          "assistant",
          "광견병 접종과 항체가 검사는 함께 상담할 수 있습니다. 희망 날짜를 아직 받지 못해 대기 상태입니다.",
          fourthAt,
        ),
      ],
    },
    {
      id: "seed-5",
      createdAt: fifthAt,
      guardianName: "정유진",
      petName: "모찌",
      petBreed: "웰시코기",
      inquirySummary: "3살 웰시코기 모찌 중성화 수술 후 실밥 제거 재진 상담",
      preferredDate: inDays(2),
      status: "예약완료",
      source: "seed",
      awaiting: null,
      memo: "실밥 제거 재진. 상처 부위는 건조하게 유지.",
      messages: [
        message("seed-5-user", "user", "웰시코기 모찌 중성화 후 실밥 제거 재진 잡고 싶어요.", fifthAt),
        message(
          "seed-5-bot",
          "assistant",
          "수술 부위 확인과 실밥 제거로 재진 예약을 확정했습니다. 내원 전 상처 부위가 젖지 않게 해 주세요.",
          fifthAt,
        ),
      ],
    },
  ];
}

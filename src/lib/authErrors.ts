import { FirebaseError } from 'firebase/app';

export function getKoreanAuthError(error: unknown): string {
  const code = error instanceof FirebaseError ? error.code : '';
  switch (code) {
    case 'auth/email-already-in-use':
      return '이미 가입된 이메일 주소입니다. 로그인하거나 다른 이메일을 사용해 주세요.';
    case 'auth/weak-password':
      return '비밀번호가 너무 약합니다. 6자 이상으로 입력해 주세요.';
    case 'auth/invalid-email':
      return '올바른 이메일 형식이 아닙니다.';
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return '이메일 또는 비밀번호가 올바르지 않습니다.';
    case 'auth/too-many-requests':
      return '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.';
    case 'auth/network-request-failed':
      return '네트워크 오류가 발생했습니다. 인터넷 연결을 확인해 주세요.';
    case 'auth/operation-not-allowed':
      return '이메일/비밀번호 로그인이 아직 활성화되지 않았습니다. Firebase 콘솔에서 이메일/비밀번호 제공업체를 켜 주세요.';
    case 'auth/user-disabled':
      return '비활성화된 계정입니다. 관리자에게 문의해 주세요.';
    default:
      return '인증 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.';
  }
}

export function getKoreanFirestoreError(error: unknown, fallback: string): string {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('Quota exceeded')) {
    return 'Firestore 일일 무료 사용량 한도를 초과했습니다. 내일(태평양 표준시 자정) 초기화됩니다.';
  }
  if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
    return '접근 권한이 없어 저장하거나 불러올 수 없습니다. 본인 계정으로 다시 로그인해 주세요.';
  }
  if (raw.includes('unavailable') || raw.includes('offline') || raw.includes('network')) {
    return '네트워크 연결이 불안정해 Firestore에 연결할 수 없습니다.';
  }
  return fallback;
}

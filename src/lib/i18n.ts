export type AppLanguage = "id" | "en";

export const DEFAULT_LANGUAGE: AppLanguage = "id";
export const LANGUAGE_COOKIE_NAME = "scrolio_lang";

export function normalizeLanguage(value?: string | null): AppLanguage {
  if (value === "en" || value === "EN") return "en";
  return "id";
}

/**
 * Simple bilingual selector for inline text that stays tightly co-located with its component.
 */
export function pickText(lang: AppLanguage, idText: string, enText: string): string {
  return lang === "en" ? enText : idText;
}

export function getLocaleCode(lang: AppLanguage): string {
  return lang === "en" ? "en-US" : "id-ID";
}

export const UI_TEXT = {
  id: {
    nav: {
      discover: "Discover",
      learningMaps: "Learning Maps",
      mapsShort: "Maps",
      level: "Level",
      howToPlay: "How to Play",
      activity: "Activity",
      settings: "Settings",
      profileShort: "Profil",
      adminDashboard: "Admin Dashboard",
      profile: "Profil",
      signIn: "Masuk",
      signUp: "Daftar Akun",
      signOut: "Keluar",
      signingOut: "Keluar...",
    },
    rightSidebar: {
      dailyProgress: "Daily Progress",
      dailyStreak: "Daily Streak",
      daysSuffix: "hari",
      dailyQuest: "Daily Quest",
      completedSuffix: "selesai",
      noActiveQuests: "Belum ada Daily Quest aktif hari ini.",
      claimExp: "Claim",
      claiming: "Claiming...",
      claimed: "Claimed",
      questCompleted: "Quest Selesai!",
      collapse: "Perkecil sidebar",
      expand: "Buka Daily Progress",
    },
    stories: {
      findCase: "Cari Kasus",
    },
    settings: {
      title: "Settings & Profile",
      subtitle:
        "Kelola informasi profil, bahasa aplikasi, tingkat kemampuan belajar, dan preferensi akun kamu.",
      avatarLabel: "Avatar Profil",
      displayNameLabel: "Nama Panggilan / Tampilan",
      displayNamePlaceholder: "Nama panggilan kamu",
      usernameLabel: "Username",
      emailLabel: "Email Akun",
      skillLevelTitle: "Tingkat Kemampuan Belajar",
      skillLevelSubtitle:
        "Pilihan ini menentukan durasi tantangan dan penyesuaian materi awal.",
      saveChanges: "Simpan Perubahan",
      saving: "Menyimpan...",
      switchAccount: "Ganti Akun",
      adminPanel: "Admin Panel",
      languageTitle: "Bahasa Aplikasi",
      languageSaved: "Bahasa berhasil diperbarui.",
      languageFailed: "Gagal menyimpan pilihan bahasa.",
      soundTitle: "Sound Effects",
      volume: "Volume",
      testSound: "Uji Suara",
      privacyTitle: "Privasi & Keamanan Akun",
      privacyDesc:
        "Perubahan profil hanya dapat dilakukan untuk akun yang sedang aktif pada sesi ini.",
    },
    onboarding: {
      nicknameTitle: "Siapa nama panggilanmu?",
      nicknamePlaceholder: "Ketik nama panggilan...",
      languageTitle: "Bahasa apa yang ingin kamu gunakan?",
      socialTitle: "Media sosial apa yang sering kamu gunakan?",
      durationTitle: "Berapa lama kamu bermain media sosial setiap hari?",
      discoveryTitle: "Dari mana kamu mendengar tentang Scrolio?",
      continueBtn: "Lanjutkan",
      finishBtn: "Mulai Belajar",
      backAria: "Kembali",
    },
    activity: {
      title: "Activity & History",
      emptyTitle: "Belum ada aktivitas tantangan",
      emptyDesc: "Selesaikan tantangan pertamamu dari Discover Feed untuk mencatat riwayat di sini.",
      exploreDiscover: "Jelajahi Discover",
    },
  },
  en: {
    nav: {
      discover: "Discover",
      learningMaps: "Learning Maps",
      mapsShort: "Maps",
      level: "Level",
      howToPlay: "How to Play",
      activity: "Activity",
      settings: "Settings",
      profileShort: "Profile",
      adminDashboard: "Admin Dashboard",
      profile: "Profile",
      signIn: "Sign In",
      signUp: "Sign Up",
      signOut: "Sign Out",
      signingOut: "Signing out...",
    },
    rightSidebar: {
      dailyProgress: "Daily Progress",
      dailyStreak: "Daily Streak",
      daysSuffix: "days",
      dailyQuest: "Daily Quest",
      completedSuffix: "done",
      noActiveQuests: "No active Daily Quests today.",
      claimExp: "Claim",
      claiming: "Claiming...",
      claimed: "Claimed",
      questCompleted: "Quest Completed!",
      collapse: "Collapse sidebar",
      expand: "Open Daily Progress",
    },
    stories: {
      findCase: "Find a Case",
    },
    settings: {
      title: "Settings & Profile",
      subtitle:
        "Manage your profile details, app language, learning level, and account preferences.",
      avatarLabel: "Profile Avatar",
      displayNameLabel: "Nickname / Display Name",
      displayNamePlaceholder: "Your nickname",
      usernameLabel: "Username",
      emailLabel: "Account Email",
      skillLevelTitle: "Learning Skill Level",
      skillLevelSubtitle:
        "This determines your challenge duration and initial difficulty.",
      saveChanges: "Save Changes",
      saving: "Saving...",
      switchAccount: "Switch Account",
      adminPanel: "Admin Panel",
      languageTitle: "App Language",
      languageSaved: "Language updated successfully.",
      languageFailed: "Failed to save language preference.",
      soundTitle: "Sound Effects",
      volume: "Volume",
      testSound: "Test Sound",
      privacyTitle: "Account Privacy & Security",
      privacyDesc:
        "Profile changes can only be made for the currently signed-in account.",
    },
    onboarding: {
      nicknameTitle: "What should we call you?",
      nicknamePlaceholder: "Enter your nickname...",
      languageTitle: "Which language do you want to use?",
      socialTitle: "Which social media do you use most?",
      durationTitle: "How long do you use social media each day?",
      discoveryTitle: "Where did you hear about Scrolio?",
      continueBtn: "Continue",
      finishBtn: "Start Learning",
      backAria: "Back",
    },
    activity: {
      title: "Activity & History",
      emptyTitle: "No challenge activity yet",
      emptyDesc: "Complete your first challenge from the Discover Feed to track your history here.",
      exploreDiscover: "Explore Discover",
    },
  },
} as const;

export type UiTextBundle = (typeof UI_TEXT)[AppLanguage];

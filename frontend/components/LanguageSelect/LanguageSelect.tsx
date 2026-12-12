"use client";

import { useTranslations } from "next-intl";
import { SPECIALIST_LANGUAGES } from "@/helper/CONST";
import MultiSelect from "../UI/MultiSelect/MultiSelect";

interface LanguageSelectProps {
  selectedLanguages: string[];
  onChange: (languages: string[]) => void;
}

export default function LanguageSelect({
  selectedLanguages,
  onChange,
}: LanguageSelectProps) {
  const tLang = useTranslations("languages");
  const tUI = useTranslations("languageSelect");

  const options = SPECIALIST_LANGUAGES.map((lang) => ({
    id: lang,
    label: tLang(lang),
  }));

  return (
    <MultiSelect
      label={tUI("Language")}
      placeholder={tUI("all")}
      options={options}
      selectedIds={selectedLanguages}
      onChange={onChange}
      showSearch={false}
    />
  );
}

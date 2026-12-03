"use client";

import { ENGLISH_HOME } from "@/living-islands/api/english";
import { useRouter } from "next/navigation";

import {
  englishCheckpointHref,
  type LiveEnglishModule,
} from "@/living-islands/api/english";
import { EnglishModuleLive } from "@/living-islands/screens/english/english-live";

import { EnglishFrame } from "../english-frame";

export function ModuleApp({
  studentId,
  today,
  stop,
}: {
  studentId: string;
  today: string;
  stop: LiveEnglishModule;
}) {
  const router = useRouter();
  return (
    <EnglishFrame studentId={studentId} today={today}>
      <EnglishModuleLive
        module={stop}
        checkpointHref={englishCheckpointHref(stop.code)}
        onBack={() => {
          router.push(ENGLISH_HOME);
          router.refresh();
        }}
        onLesson={(key) =>
          router.push(`/islands/english/lessons/${encodeURIComponent(key)}`)
        }
      />
    </EnglishFrame>
  );
}

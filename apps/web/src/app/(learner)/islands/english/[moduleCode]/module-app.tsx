"use client";

import { useRouter } from "next/navigation";

import type { LiveEnglishModule } from "@/living-islands/api/english";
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
        checkpointHref="/english"
        onBack={() => {
          router.push("/islands");
          router.refresh();
        }}
        onLesson={(key) =>
          router.push(`/islands/english/lessons/${encodeURIComponent(key)}`)
        }
      />
    </EnglishFrame>
  );
}

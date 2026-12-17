"use client";

import { useParams } from "next/navigation";
import {
  TemplateDetail,
  TemplateNotFound,
} from "@/components/features/templates/template-detail";
import { validTemplateID } from "@/lib/templates";

export default function TemplatePage() {
  const { templateID } = useParams<{ templateID: string }>();
  const id = validTemplateID(templateID);
  return id === null ? (
    <TemplateNotFound />
  ) : (
    <TemplateDetail key={id} id={id} />
  );
}

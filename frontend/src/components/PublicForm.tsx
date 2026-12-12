"use client";
import { useParams } from "next/navigation";
import { Survey } from "@/lib/types";
import { useData } from "@/lib/api";
import { Loading } from "./ui";
import Respondent from "./Respondent";
export default function PublicForm() {
  const { id } = useParams<{ id: string }>();
  const state = useData<Survey>("/public/forms/" + id);
  return state.data ? (
    <Respondent doc={state.data} publicId={id} />
  ) : (
    <Loading {...state} />
  );
}

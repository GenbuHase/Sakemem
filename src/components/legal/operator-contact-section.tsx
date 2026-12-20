import { getOperatorInfo } from "@/lib/metadata/site";

export function OperatorContactSection({ sectionNumber }: { sectionNumber: number }) {
  const { operatorName, contactEmail, reportUrl } = getOperatorInfo();
  const hasAnyContact = Boolean(operatorName || contactEmail || reportUrl);

  return (
    <section className="space-y-2">
      <h2 className="text-base font-semibold text-zinc-900">
        {sectionNumber}. 運営者情報・お問い合わせ・通報窓口
      </h2>
      {hasAnyContact ? (
        <ul className="space-y-1">
          {operatorName ? <li>運営者: {operatorName}</li> : null}
          {contactEmail ? (
            <li>
              お問い合わせ:{" "}
              <a
                href={`mailto:${contactEmail}`}
                className="font-medium text-zinc-900 underline underline-offset-2 hover:text-zinc-700"
              >
                {contactEmail}
              </a>
            </li>
          ) : null}
          {reportUrl ? (
            <li>
              不適切コンテンツの通報・削除依頼:{" "}
              <a
                href={reportUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-zinc-900 underline underline-offset-2 hover:text-zinc-700"
              >
                お問い合わせフォーム
              </a>
            </li>
          ) : null}
        </ul>
      ) : (
        <p>
          運営者情報およびお問い合わせ・不適切コンテンツの通報窓口は、公開環境の設定（環境変数）に応じて表示されます。
        </p>
      )}
    </section>
  );
}

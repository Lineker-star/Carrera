import "server-only";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { createElement, type ReactElement } from "react";
import {
  CertificateDocument,
  type CertificateData,
} from "./certificate-document";

export function renderCertificatePdf(data: CertificateData): Promise<Buffer> {
  return renderToBuffer(
    createElement(CertificateDocument, {
      data,
    }) as unknown as ReactElement<DocumentProps>,
  );
}

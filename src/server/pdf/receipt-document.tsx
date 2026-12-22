import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";

export type ReceiptData = {
  locale: "fr" | "en";
  receiptNo: string;
  date: string;
  buyer: string;
  item: string;
  amount: string;
  fee: string | null;
  method: string;
  reference: string;
};

const L = {
  fr: {
    title: "Reçu de paiement",
    no: "Reçu n°",
    date: "Date",
    buyer: "Client",
    item: "Article",
    total: "Total payé",
    method: "Moyen de paiement",
    ref: "Référence",
    note: "Mega J Technologies — Carreraa. Ce reçu atteste d'un paiement reçu.",
  },
  en: {
    title: "Payment receipt",
    no: "Receipt no.",
    date: "Date",
    buyer: "Customer",
    item: "Item",
    total: "Total paid",
    method: "Payment method",
    ref: "Reference",
    note: "Mega J Technologies — Carreraa. This receipt confirms a payment received.",
  },
};

const s = StyleSheet.create({
  page: {
    padding: 48,
    fontSize: 11,
    fontFamily: "Helvetica",
    color: "#0f172a",
  },
  brand: { fontSize: 20, fontFamily: "Helvetica-Bold", color: "#0b3a5b" },
  title: { fontSize: 14, marginTop: 4, marginBottom: 24, color: "#475569" },
  row: {
    flexDirection: "row",
    paddingVertical: 6,
    borderBottom: "1pt solid #e2e8f0",
  },
  label: { width: 150, color: "#64748b" },
  value: { flex: 1 },
  total: { flexDirection: "row", paddingVertical: 10, marginTop: 8 },
  totalValue: { flex: 1, fontSize: 14, fontFamily: "Helvetica-Bold" },
  note: {
    position: "absolute",
    bottom: 40,
    left: 48,
    right: 48,
    fontSize: 9,
    color: "#64748b",
  },
});

export function ReceiptDocument({ data }: { data: ReceiptData }) {
  const t = L[data.locale];
  const rows: [string, string][] = [
    [t.no, data.receiptNo],
    [t.date, data.date],
    [t.buyer, data.buyer],
    [t.item, data.item],
    [t.method, data.method],
    [t.ref, data.reference],
  ];
  return (
    <Document title={`${t.title} ${data.receiptNo}`} author="Carreraa">
      <Page size="A4" style={s.page}>
        <Text style={s.brand}>Carreraa</Text>
        <Text style={s.title}>{t.title}</Text>
        {rows.map(([k, v]) => (
          <View key={k} style={s.row}>
            <Text style={s.label}>{k}</Text>
            <Text style={s.value}>{v}</Text>
          </View>
        ))}
        <View style={s.total}>
          <Text style={s.label}>{t.total}</Text>
          <Text style={s.totalValue}>{data.amount}</Text>
        </View>
        <Text style={s.note}>{t.note}</Text>
      </Page>
    </Document>
  );
}

declare module 'html2pdf.js' {
  interface Html2PdfOptions {
    filename?: string
    html2canvas?: any
    jsPDF?: any
  }

  interface Html2Pdf {
    from(element: string | HTMLElement): Html2Pdf
    set(options: Html2PdfOptions): Html2Pdf
    save(): Promise<void>
  }

  function html2pdf(): Html2Pdf
  export default html2pdf
}

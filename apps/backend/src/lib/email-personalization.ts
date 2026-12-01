type EmailContent = { subject: string; html?: string; text?: string }
export function personalizeEmail(content: EmailContent, firstName?: string | null): EmailContent {
  const name = firstName?.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 80) || "there"
  const escaped = name.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]!))
  const merge = (source: string, html = false) => source
    .replace(/{{\s*(?:first_name|firstName)\s*}}/g, () => html ? escaped : name)
    .replace(/\b(Kia ora|Hi|Hey|Hello|Thanks)(?:\s|<!--[\s\S]*?-->)+there(?:<!--[\s\S]*?-->)*(\s*[—–]|[,!])/g, (_, greeting, punctuation) => `${greeting} ${html ? escaped : name}${punctuation}`)
  return { subject: merge(content.subject), ...(content.html !== undefined ? { html: merge(content.html, true) } : {}), ...(content.text !== undefined ? { text: merge(content.text) } : {}) }
}

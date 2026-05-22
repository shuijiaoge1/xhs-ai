import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  host: 'smtp.qq.com',
  port: 465,
  secure: true,
  auth: {
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
  },
});

export async function sendVerificationEmail(to, token) {
  const baseUrl = process.env.BASE_URL || 'http://localhost:3000';
  const verifyUrl = `${baseUrl}/api/auth/verify-email?token=${token}`;

  await transporter.sendMail({
    from: `"灵墨AI" <${process.env.SMTP_USER || ''}>`,
    to,
    subject: '验证你的灵墨AI账号',
    html: `
      <div style="max-width:480px;margin:0 auto;padding:32px;font-family:sans-serif">
        <h2 style="color:#ff2442">灵墨AI 🎨</h2>
        <p style="font-size:16px;color:#333">感谢注册！请点击下方按钮验证你的邮箱：</p>
        <a href="${verifyUrl}" style="display:inline-block;padding:12px 32px;background:#ff2442;color:#fff;text-decoration:none;border-radius:8px;font-size:16px;margin:16px 0">
          验证邮箱
        </a>
        <p style="font-size:12px;color:#999">如果按钮无法点击，请复制以下链接到浏览器：</p>
        <p style="font-size:12px;color:#999;word-break:break-all">${verifyUrl}</p>
        <hr style="border:none;border-top:1px solid #eee;margin:24px 0">
        <p style="font-size:12px;color:#aaa">此链接24小时内有效。如果你没有注册灵墨AI，请忽略此邮件。</p>
      </div>
    `,
  });
}

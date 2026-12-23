// English source messages of the mail.bot answer state machine.
// Source: odoo-old/addons/mail_bot/models/mail_bot.py (pinned 67611077d3ee)
//   _get_answer :57-195
// The `_()` / `env._()` translations are not ported: callers translate these
// English msgids and then interpolate the style dict with renderAnswerTemplate.
// `%(name)s` placeholders refer to ODOOBOT_STYLE keys (style.ts).

export const MESSAGES = {
  onboardingEmojiAccepted:
    "Wow, you're a natural!%(new_line)s Use @username to mention someone and grab their attention.%(new_line)s %(bold_start)sTry mentioning me by typing%(bold_end)s %(command_start)s@OdooBot%(command_end)s in your message.",
  onboardingPingAccepted:
    "Yep, I'm here! 🎉 %(new_line)sNow, try %(bold_start)ssending an attachment%(bold_end)s 📎 - maybe a picture of your cute dog... 🐕",
  onboardingAttachmentAccepted:
    "Wonderful! 😇%(new_line)sTry typing %(command_start)s::%(command_end)s to use canned responses. I've created a temporary one just for you.",
  onboardingCannedResponses: [
    'Great! You can customize %(bold_start)scanned responses%(bold_end)s in the Discuss app settings.',
    'To use special commands, %(bold_start)sstart your message with a %(bold_end)s %(command_start)s/%(command_end)s. For example, try typing %(command_start)s/help%(command_end)s.',
  ],
  onboardingCommandHelp:
    "That's the end of this overview. You can %(bold_start)sclose this conversation%(bold_end)s or type %(command_start)sstart the tour%(command_end)s to see it again. Enjoy exploring Odoo!",
  onboardingCommandRepeat:
    "It looks like you're not sure what to do next. Please type %(command_start)s/%(command_end)s to see the suggestions, then select %(command_start)shelp%(command_end)s and press Enter.",
  startTour: 'To get started, try sending me an emoji 😊',
  love: "Aaaaaw that's really cute but, you know, bots don't work that way. You're too human for me! Let's keep it professional ❤️",
  swear: "That's not nice! I'm a bot but I have feelings... 💔",
  genericHelp:
    "Unfortunately, I'm just a bot 😞 I don't understand that.%(new_line)sIf you need help exploring our apps, please check out %(document_link_start)sour documentation%(document_link_end)s or %(slides_link_start)sour videos%(slides_link_end)s.",
  onboardingEmojiRepeat:
    'Not quite. To continue the tour, please send an emoji by typing %(command_start)s:)%(command_end)s and pressing Enter, or by clicking the %(smile_icon)s icon to pick one.',
  onboardingPingRepeat:
    "Sorry, I'm not listening right now. To get my attention, %(bold_start)smention me%(bold_end)s by typing %(command_start)s@OdooBot%(command_end)s and selecting me.",
  onboardingAttachmentRepeat:
    'To %(bold_start)ssend an attachment%(bold_end)s, first click the %(plus_icon)s icon, then select %(paperclip_icon)s Attach files.',
  onboardingCannedRepeat:
    "Not sure what you're doing? Please type %(command_start)s::%(command_end)s to see canned responses. Select one and press Enter.",
  fallback: [
    "I'm not smart enough to answer your question.%(new_line)sTo follow my guide, ask: %(command_start)sstart the tour%(command_end)s.",
    'Hmmm...',
    "I'm afraid I don't understand. Sorry!",
    "Sorry I'm sleepy. Or not! Maybe I'm just trying to hide my unawareness of human language...%(new_line)sI can show you features if you write: %(command_start)sstart the tour%(command_end)s.",
  ],
} as const;

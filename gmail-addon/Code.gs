/**
 * ScamScan for Gmail — "Scan this email".
 *
 * Opening an email shows a card with a single button. Only when the user
 * presses it does the add-on read that one message (sender address, subject,
 * plain-text body — never attachments) and POST it once to ScamScan's
 * /api/analyze endpoint. Nothing is stored by the add-on.
 *
 * Product rules carried over from the site: describe the interaction, never
 * the person; never call a message "safe".
 */

var SCAMSCAN_SITE = 'https://getscamscan.com';
var MAX_CHARS = 6000; // the API trims message text to this length too
var MAX_FINDINGS = 4;

var VERDICTS = {
  insufficient_evidence: 'Insufficient evidence',
  low_apparent_risk: 'Looks clearer — not proof it is genuine',
  some_concerns: 'Some concerns',
  high_risk: 'High risk',
  critical_risk: 'Critical risk'
};

var VERDICT_COLORS = {
  insufficient_evidence: '#5f6368',
  low_apparent_risk: '#1e7e34',
  some_concerns: '#b06000',
  high_risk: '#c5221f',
  critical_risk: '#8b0000'
};

// ---- Triggers ---------------------------------------------------------------

/** Shown when the add-on is opened with no email selected. */
function onHomepage() {
  return CardService.newCardBuilder()
    .setHeader(CardService.newCardHeader().setTitle('ScamScan'))
    .addSection(
      CardService.newCardSection().addWidget(
        CardService.newTextParagraph().setText(
          'Open an email, then press <b>Scan this email</b> to check it for scam warning signs.'
        )
      )
    )
    .build();
}

/** Contextual trigger: an email was opened. Reads nothing until the user asks. */
function onGmailMessageOpen(e) {
  var messageId = e && e.gmail && e.gmail.messageId;
  if (!messageId) return onHomepage();

  var action = CardService.newAction()
    .setFunctionName('scanEmail')
    .setParameters({ messageId: messageId })
    .setLoadIndicator(CardService.LoadIndicator.SPINNER);

  var section = CardService.newCardSection()
    .addWidget(
      CardService.newTextParagraph().setText(
        'Check this email for signs of a scam — fake job offers, payment requests, ' +
          'lookalike addresses and more.'
      )
    )
    .addWidget(
      CardService.newTextButton()
        .setText('Scan this email')
        .setTextButtonStyle(CardService.TextButtonStyle.FILLED)
        .setOnClickAction(action)
    )
    .addWidget(
      CardService.newTextParagraph().setText(
        '<font color="#5f6368">Sends the sender address, subject and text of this email to ' +
          'ScamScan once for analysis. Attachments are never sent. Nothing is stored.</font>'
      )
    );

  return CardService.newCardBuilder()
    .setHeader(CardService.newCardHeader().setTitle('ScamScan').setSubtitle('Is this email a scam?'))
    .addSection(section)
    .build();
}

// ---- Action -----------------------------------------------------------------

/** Button handler: read the open message, scan it, show the result. */
function scanEmail(e) {
  var messageId = e && e.parameters && e.parameters.messageId;
  var message;
  try {
    // Required with the current-message scopes before the message can be read.
    GmailApp.setCurrentMessageAccessToken(e.gmail.accessToken);
    message = GmailApp.getMessageById(messageId);
  } catch (err) {
    return pushCard(errorCard('Couldn’t read this email. Close and reopen it, then try again.'));
  }
  if (!message) return pushCard(errorCard('Couldn’t read this email. Please try again.'));

  var sender = extractAddress(message.getFrom());
  var subject = (message.getSubject() || '').trim();
  var body = (message.getPlainBody() || '').replace(/\r\n/g, '\n').trim();

  var text = (subject ? 'Subject: ' + subject + '\n\n' : '') + body;
  text = text.slice(0, MAX_CHARS).trim();
  if (!text) return pushCard(errorCard('This email has no text to scan.'));

  var payload = { message: text, contactSource: 'email' };
  if (sender) payload.email = sender;

  var response;
  try {
    response = UrlFetchApp.fetch(SCAMSCAN_SITE + '/api/analyze', {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(payload),
      muteHttpExceptions: true,
      followRedirects: false
    });
  } catch (err) {
    return pushCard(errorCard('Couldn’t reach ScamScan. Please try again in a moment.'));
  }

  var status = response.getResponseCode();
  var data = null;
  try {
    data = JSON.parse(response.getContentText());
  } catch (err) {
    data = null;
  }
  var serverError = data && typeof data.error === 'string' ? data.error : '';

  if (status === 429) {
    return pushCard(
      errorCard(serverError || 'ScamScan is busy right now — please try again in a minute.')
    );
  }
  if (status < 200 || status >= 300) {
    return pushCard(
      errorCard(serverError || 'ScamScan couldn’t check this email right now. Please try again.')
    );
  }
  if (!data || !data.risk_level) {
    return pushCard(errorCard('ScamScan returned an unexpected response. Please try again.'));
  }
  return pushCard(resultCard(data));
}

// ---- Cards ------------------------------------------------------------------

function resultCard(data) {
  var level = VERDICTS[data.risk_level] ? data.risk_level : 'insufficient_evidence';
  var card = CardService.newCardBuilder().setHeader(
    CardService.newCardHeader().setTitle('ScamScan result')
  );

  var verdict = CardService.newCardSection()
    .addWidget(
      CardService.newDecoratedText()
        .setTopLabel('Risk level')
        .setText('<b><font color="' + VERDICT_COLORS[level] + '">' + VERDICTS[level] + '</font></b>')
        .setBottomLabel(data.confidence ? 'Confidence: ' + esc(data.confidence) : '')
        .setWrapText(true)
    );
  if (level === 'low_apparent_risk') {
    verdict.addWidget(
      CardService.newTextParagraph().setText(
        'Keep verifying the sender through official channels you find yourself.'
      )
    );
  }
  if (data.recommended_action) {
    verdict.addWidget(
      CardService.newDecoratedText()
        .setTopLabel('What to do')
        .setText(esc(data.recommended_action))
        .setWrapText(true)
    );
  }
  card.addSection(verdict);

  var concerning =
    data.findings && Array.isArray(data.findings.concerning)
      ? data.findings.concerning
          .filter(function (f) {
            return f && typeof f.explanation === 'string' && f.explanation;
          })
          .slice(0, MAX_FINDINGS)
      : [];
  if (concerning.length) {
    var findings = CardService.newCardSection().setHeader('What raised concern');
    concerning.forEach(function (f) {
      findings.addWidget(CardService.newTextParagraph().setText('• ' + esc(f.explanation)));
    });
    card.addSection(findings);
  }

  var reply = data.suggested_reply;
  if (reply && typeof reply.text === 'string' && reply.text.trim()) {
    var replySection = CardService.newCardSection()
      .setHeader(reply.mode === 'dont_reply' ? 'If you’ve already replied' : 'Suggested reply')
      .setCollapsible(true)
      .setNumUncollapsibleWidgets(reply.note ? 2 : 1);
    if (reply.note) {
      replySection.addWidget(
        CardService.newTextParagraph().setText('<i>' + esc(reply.note) + '</i>')
      );
    }
    replySection.addWidget(CardService.newTextParagraph().setText(esc(reply.text)));
    card.addSection(replySection);
  }

  var links = CardService.newCardSection();
  if (typeof data.share_token === 'string' && data.share_token) {
    links.addWidget(
      CardService.newTextButton()
        .setText('See full result')
        .setOpenLink(
          CardService.newOpenLink().setUrl(
            SCAMSCAN_SITE + '/r/' + encodeURIComponent(data.share_token)
          )
        )
    );
  }
  links.addWidget(
    CardService.newTextParagraph().setText(
      '<font color="#5f6368">ScamScan assesses the approach, not the person, and can’t prove ' +
        'any message is genuine.</font>'
    )
  );
  card.addSection(links);

  return card.build();
}

function errorCard(text) {
  return CardService.newCardBuilder()
    .setHeader(CardService.newCardHeader().setTitle('ScamScan'))
    .addSection(CardService.newCardSection().addWidget(CardService.newTextParagraph().setText(esc(text))))
    .build();
}

function pushCard(card) {
  return CardService.newActionResponseBuilder()
    .setNavigation(CardService.newNavigation().pushCard(card))
    .build();
}

// ---- Helpers ----------------------------------------------------------------

/** "Jane Doe <jane@example.com>" → "jane@example.com". */
function extractAddress(from) {
  if (!from) return '';
  var m = String(from).match(/<([^<>\s]+@[^<>\s]+)>/);
  var addr = m ? m[1] : String(from).trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr) ? addr.slice(0, 300) : '';
}

/** Card text widgets accept limited HTML, so escape server-provided text. */
function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

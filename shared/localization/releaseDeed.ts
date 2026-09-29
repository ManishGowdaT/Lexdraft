import { DocumentLanguage } from './types';

/** Version reserved for the first reviewed Release Deed localization set. */
export const RELEASE_DEED_STATIC_CONTENT_VERSION = '1.0';

/**
 * Kannada content is intentionally absent until the fixed legal wording is
 * reviewed and approved. Keeping the registry explicit lets the wizard fail
 * closed instead of falling back to English or machine-translating clauses.
 */
export interface ReleaseDeedStaticContent {
  staticText: Record<string, string>;
  approvedBy: string;
  approvedAt: string;
}

export const RELEASE_DEED_KANNADA_STATIC_TEXT: Record<string, string> = {
  'RELEASE DEED': 'ಹಕ್ಕು ಬಿಡುಗಡೆ ಪತ್ರ',
  'THIS DEED OF RELEASE IS MADE AND EXECUTED ON THIS THE ': 'ಈ ಹಕ್ಕು ಬಿಡುಗಡೆ ಪತ್ರವನ್ನು ',
  ' AT ': ' ರಂದು ',
  'BY': 'ಇವರಿಂದ',
  'IN FAVOUR OF': 'ಇವರ ಪರವಾಗಿ',
  'Hereinafter referred to as the <strong>&ldquo;RELEASORS&rdquo;</strong>': 'ಇನ್ನು ಮುಂದೆ <strong>&ldquo;ಹಕ್ಕು ಬಿಡುಗಡೆದಾರರು&rdquo;</strong> ಎಂದು ಕರೆಯಲ್ಪಡುವವರು',
  'Hereinafter referred to as the <strong>&ldquo;RELEASEE&rdquo;</strong>': 'ಇನ್ನು ಮುಂದೆ <strong>&ldquo;ಹಕ್ಕು ಸ್ವೀಕರಿಸುವವರು&rdquo;</strong> ಎಂದು ಕರೆಯಲ್ಪಡುವವರು',
  '(Which term shall unless repugnant to the context shall mean and include their heirs, legal representatives, assigns, administrators and executors) of the One part.': '(ಯಾವ ಪದವು ಸಂದರ್ಭಕ್ಕೆ ವಿರುದ್ಧವಾಗಿರದಿದ್ದಲ್ಲಿ, ಆ ಪದವು ಅವರ ವಾರಸುದಾರರು, ಕಾನೂನು ಪ್ರತಿನಿಧಿಗಳು, ಹಕ್ಕು ವರ್ಗೀಕರಿಸಲ್ಪಟ್ಟವರು, ನಿರ್ವಾಹಕರು ಮತ್ತು ಕಾರ್ಯನಿರ್ವಾಹಕರನ್ನೂ ಒಳಗೊಂಡಿರುತ್ತದೆ) ಮೊದಲ ಪಕ್ಷದವರು.',
  '(Which term shall unless repugnant to the context shall mean and include his heirs, legal representatives, assigns, administrators and executors) of the other part.': '(ಯಾವ ಪದವು ಸಂದರ್ಭಕ್ಕೆ ವಿರುದ್ಧವಾಗಿರದಿದ್ದಲ್ಲಿ, ಆ ಪದವು ಅವರ ವಾರಸುದಾರರು, ಕಾನೂನು ಪ್ರತಿನಿಧಿಗಳು, ಹಕ್ಕು ವರ್ಗೀಕರಿಸಲ್ಪಟ್ಟವರು, ನಿರ್ವಾಹಕರು ಮತ್ತು ಕಾರ್ಯನಿರ್ವಾಹಕರನ್ನೂ ಒಳಗೊಂಡಿರುತ್ತದೆ) ಮತ್ತೊಂದು ಪಕ್ಷದವರು.',
  'Aged about ': 'ವಯಸ್ಸು ಸುಮಾರು ',
  ' years': ' ವರ್ಷಗಳು',
  '<strong>WHEREAS</strong>': 'ಯಾಕೆಂದರೆ',
  ', the Releasors are related to the Releasee as ': ', ಹಕ್ಕು ಬಿಡುಗಡೆದಾರರು ಹಕ್ಕು ಸ್ವೀಕರಿಸುವವರೊಂದಿಗೆ ',
  ' was the absolute owner of the Schedule property having acquired the same by way of ': ' ಅವರು ಅನುಸೂಚಿತ ಆಸ್ತಿಯ ಸಂಪೂರ್ಣ ಮಾಲೀಕರಾಗಿದ್ದು, ಅದನ್ನು ',
  ' from ': ' ರಿಂದ ',
  ' under document number ': ' ದಾಖಲೆ ಸಂಖ್ಯೆ ',
  ', Book ': ', ಪುಸ್ತಕ ',
  ', Volume ': ', ಸಂಪುಟ ',
  ', pages ': ', ಪುಟಗಳು ',
  ', registered on ': ', ನೋಂದಾಯಿಸಲ್ಪಟ್ಟ ದಿನಾಂಕ ',
  ' at ': ' ನಲ್ಲಿ ',
  ' died on ': ' ಅವರು ',
  ' and the title devolved accordingly.': ' ರಂದು ನಿಧನರಾದರು ಮತ್ತು ಹಕ್ಕು ಅದಕ್ಕೆ ಅನುಗುಣವಾಗಿ ವರ್ಗಾಯಿಸಲಾಯಿತು.',
  ' has the khatha ': ' ಅವರ ಖಾತೆ ',
  ' transferred in their name pursuant to the death of ': ' ಅವರ ನಿಧನದ ನಂತರ ಅವರ ಹೆಸರಿಗೆ ವರ್ಗಾಯಿಸಲ್ಪಟ್ಟಿದ್ದು, ',
  ' recorded in their name': ' ಅವರ ಹೆಸರಲ್ಲಿ ದಾಖಲಾಗಿದ್ದು',
  ' by way of ': ' ಮೂಲಕ ',
  'The prior instrument challenged was ': 'ಹಿಂದಿನ ಪ್ರಶ್ನಿಸಲಾದ ದಾಖಲೆ ',
  'the prior instrument challenged was ': 'ಹಿಂದಿನ ಪ್ರಶ್ನಿಸಲಾದ ದಾಖಲೆ ',
  'The dispute was before ': 'ವಿವಾದವು ',
  ', which was dismissed on ': ', ಇದನ್ನು ',
  '. The appeal reference is ': '. ಮೇಲ್ಮನವಿ ಉಲ್ಲೇಖವು ',
  ' before ': ' ನ್ಯಾಯಾಲಯದ ಮುಂದೆ ',
  ' The matter was referred to mediation before ': ' ಈ ವಿಷಯವನ್ನು ಮಧ್ಯಸ್ಥಿಕೆಗಾಗಿ ',
  'The appeal reference is ': 'ಮೇಲ್ಮನವಿ ಉಲ್ಲೇಖವು ',
  'the property/life-interest arrangement is ': 'ಆಸ್ತಿ/ಜೀವಿತಾವಧಿ ಹಕ್ಕಿನ ವ್ಯವಸ್ಥೆಯು ',
  'The release is made in consideration of the arrangement stated above.': 'ಮೇಲಿನ ವ್ಯವಸ್ಥೆಯ ಪ್ರತಿಫಲವಾಗಿ ಈ ಹಕ್ಕು ಬಿಡುಗಡೆ ಮಾಡಲಾಗಿದೆ.',
  'the release is made in consideration of the arrangement stated above.': 'ಮೇಲಿನ ವ್ಯವಸ್ಥೆಯ ಪ್ರತಿಫಲವಾಗಿ ಈ ಹಕ್ಕು ಬಿಡುಗಡೆ ಮಾಡಲಾಗಿದೆ.',
  'the monetary consideration is ': 'ಹಣಕಾಸಿನ ಪ್ರತಿಫಲವು ',
  ', with monthly maintenance of ': ', ಮಾಸಿಕ ನಿರ್ವಹಣಾ ಮೊತ್ತ ',
  ' payable to ': ' ಇವರಿಗೆ ',
  ' for ': ' ಅವಧಿಗೆ ಪಾವತಿಸಬೇಕಾಗಿದೆ ',
  'the Schedule property is represented as free from encumbrances, charges, liens, claims, attachments or litigations.': 'ಅನುಸೂಚಿತ ಆಸ್ತಿಯು ಯಾವುದೇ ಭಾರಗಳು, ಶುಲ್ಕಗಳು, ಹಕ್ಕುಭಾರಗಳು, ದಾವೆಗಳು, ಜಪ್ತಿಗಳು ಅಥವಾ ವ್ಯಾಜ್ಯಗಳಿಂದ ಮುಕ್ತವಾಗಿದೆ ಎಂದು ಪ್ರತಿನಿಧಿಸಲಾಗಿದೆ.',
  'NOW THIS DEED OF RELEASE WITNESSTH AS FOLLOWS:-': 'ಈ ಹಕ್ಕು ಬಿಡುಗಡೆ ಪತ್ರವು ಕೆಳಕಂಡಂತೆ ಸಾಕ್ಷ್ಯಪಡಿಸುತ್ತದೆ:-',
  'In consideration thereof, the Releasors, out of their free will and consent, do hereby RELEASE, CONVEY, TRANSFER AND GRANT unto the Releasee, absolutely and forever their share in the Schedule property, together with all rights, easements, privileges, belonging to or appurtenant thereto, with no restrictions whatsoever from the Releasor or their agents, legal representatives or any person claiming under them. Except the releasors and releasee no one has any claim whatsoever in respect of the schedule property.': 'ಇದರ ಪ್ರತಿಫಲವಾಗಿ, ಹಕ್ಕು ಬಿಡುಗಡೆದಾರರು ತಮ್ಮ ಸ್ವತಂತ್ರ ಇಚ್ಛೆ ಮತ್ತು ಸಮ್ಮತಿಯಿಂದ, ಅನುಸೂಚಿತ ಆಸ್ತಿಯಲ್ಲಿ ತಮ್ಮ ಪಾಲನ್ನು, ಅದಕ್ಕೆ ಸೇರಿದ ಅಥವಾ ಸಂಬಂಧಿಸಿದ ಎಲ್ಲಾ ಹಕ್ಕುಗಳು, ದಾರಿಹಕ್ಕುಗಳು ಮತ್ತು ಸೌಲಭ್ಯಗಳೊಂದಿಗೆ, ಯಾವುದೇ ನಿರ್ಬಂಧವಿಲ್ಲದೆ, ಹಕ್ಕು ಸ್ವೀಕರಿಸುವವರಿಗೆ ಸಂಪೂರ್ಣವಾಗಿ ಮತ್ತು ಶಾಶ್ವತವಾಗಿ ಬಿಡುಗಡೆ ಮಾಡುತ್ತಾರೆ, ಹಸ್ತಾಂತರಿಸುತ್ತಾರೆ, ವರ್ಗಾಯಿಸುತ್ತಾರೆ ಮತ್ತು ನೀಡುತ್ತಾರೆ. ಹಕ್ಕು ಬಿಡುಗಡೆದಾರರು ಮತ್ತು ಹಕ್ಕು ಸ್ವೀಕರಿಸುವವರ ಹೊರತು ಬೇರೆ ಯಾರಿಗೂ ಅನುಸೂಚಿತ ಆಸ್ತಿಯ ಕುರಿತು ಯಾವುದೇ ಹಕ್ಕು ಇಲ್ಲ.',
  'The Releasors hereby relinquish all their rights, share, ownership, title and physical possession in the Schedule property in favour of the Releasee. The Releasee to hold and enjoy the same as an absolute owner.': 'ಹಕ್ಕು ಬಿಡುಗಡೆದಾರರು ಅನುಸೂಚಿತ ಆಸ್ತಿಯಲ್ಲಿನ ತಮ್ಮ ಎಲ್ಲಾ ಹಕ್ಕು, ಪಾಲು, ಮಾಲೀಕತ್ವ, ಶೀರ್ಷಿಕೆ ಮತ್ತು ಭೌತಿಕ ಸ್ವಾಧೀನವನ್ನು ಹಕ್ಕು ಸ್ವೀಕರಿಸುವವರ ಪರವಾಗಿ ತ್ಯಜಿಸುತ್ತಾರೆ. ಹಕ್ಕು ಸ್ವೀಕರಿಸುವವರು ಅದನ್ನು ಸಂಪೂರ್ಣ ಮಾಲೀಕರಾಗಿ ಹೊಂದಿ ಅನುಭವಿಸಬೇಕು.',
  'The Releasee shall hereafter has acquired the absolute ownership, title in the Schedule property and shall be entitled to deal with the Schedule property in any manner of his choice.': 'ಇನ್ನುಮುಂದೆ ಹಕ್ಕು ಸ್ವೀಕರಿಸುವವರು ಅನುಸೂಚಿತ ಆಸ್ತಿಯ ಸಂಪೂರ್ಣ ಮಾಲೀಕತ್ವ ಮತ್ತು ಶೀರ್ಷಿಕೆಯನ್ನು ಹೊಂದಿದ್ದು, ತಮ್ಮ ಆಯ್ಕೆಯ ಯಾವುದೇ ರೀತಿಯಲ್ಲಿ ಅನುಸೂಚಿತ ಆಸ್ತಿಯೊಂದಿಗೆ ವ್ಯವಹರಿಸಲು ಅರ್ಹರಾಗಿರುತ್ತಾರೆ.',
  'This Deed of Release is executed by the Releasors in favour of the Releasee, the Schedule property is free from all encumbrances, charges, liens, claims, attachments or litigations thereto.': 'ಈ ಹಕ್ಕು ಬಿಡುಗಡೆ ಪತ್ರವನ್ನು ಹಕ್ಕು ಬಿಡುಗಡೆದಾರರು ಹಕ್ಕು ಸ್ವೀಕರಿಸುವವರ ಪರವಾಗಿ ಜಾರಿಗೊಳಿಸಿದ್ದು, ಅನುಸೂಚಿತ ಆಸ್ತಿಯು ಎಲ್ಲಾ ಭಾರಗಳು, ಶುಲ್ಕಗಳು, ಹಕ್ಕುಭಾರಗಳು, ದಾವೆಗಳು, ಜಪ್ತಿಗಳು ಅಥವಾ ಅದಕ್ಕೆ ಸಂಬಂಧಿಸಿದ ವ್ಯಾಜ್ಯಗಳಿಂದ ಮುಕ್ತವಾಗಿದೆ.',
  'The Releasors does further undertakes to perform all acts, things and execute all further documents that may become or be found necessary to the Releasee to protect and to perfect his absolute rights in relation to the Schedule property.': 'ಹಕ್ಕು ಬಿಡುಗಡೆದಾರರು, ಅನುಸೂಚಿತ ಆಸ್ತಿಗೆ ಸಂಬಂಧಿಸಿದ ತಮ್ಮ ಸಂಪೂರ್ಣ ಹಕ್ಕುಗಳನ್ನು ರಕ್ಷಿಸಲು ಮತ್ತು ಪರಿಪೂರ್ಣಗೊಳಿಸಲು ಹಕ್ಕು ಸ್ವೀಕರಿಸುವವರಿಗೆ ಅಗತ್ಯವಾಗಬಹುದಾದ ಅಥವಾ ಅಗತ್ಯವೆಂದು ಕಂಡುಬರುವ ಎಲ್ಲಾ ಕಾರ್ಯಗಳನ್ನು ನಿರ್ವಹಿಸಲು ಮತ್ತು ಮುಂದಿನ ಎಲ್ಲಾ ದಾಖಲೆಗಳನ್ನು ಜಾರಿಗೊಳಿಸಲು ಮತ್ತಷ್ಟು ಒಪ್ಪಿಕೊಳ್ಳುತ್ತಾರೆ.',
  'The relasors further covenants that they have no past, present or future claim over the schedule property against the relasee herein or against any other persons in respect of the schedule property.': 'ಹಕ್ಕು ಬಿಡುಗಡೆದಾರರು ಅನುಸೂಚಿತ ಆಸ್ತಿಯ ಕುರಿತು ಹಕ್ಕು ಸ್ವೀಕರಿಸುವವರ ವಿರುದ್ಧ ಅಥವಾ ಅನುಸೂಚಿತ ಆಸ್ತಿಗೆ ಸಂಬಂಧಿಸಿದ ಬೇರೆ ಯಾವುದೇ ವ್ಯಕ್ತಿಯ ವಿರುದ್ಧ ಭೂತಕಾಲ, ವರ್ತಮಾನ ಅಥವಾ ಭವಿಷ್ಯದಲ್ಲಿ ಯಾವುದೇ ಹಕ್ಕು ಅಥವಾ ದಾವೆ ಇಲ್ಲವೆಂದು ಮತ್ತಷ್ಟು ಒಪ್ಪಿಕೊಳ್ಳುತ್ತಾರೆ.',
  'The relasors further covenants that the releasee shall enjoy the schedule property as the absolute owner thereof at his convenience and he is entitled to, sell, mortgage, lease the schedule property at his pleasure.': 'ಹಕ್ಕು ಬಿಡುಗಡೆದಾರರು ಮತ್ತಷ್ಟು ಒಪ್ಪಿಕೊಳ್ಳುವುದೇನೆಂದರೆ, ಹಕ್ಕು ಸ್ವೀಕರಿಸುವವರು ಅನುಸೂಚಿತ ಆಸ್ತಿಯನ್ನು ಸಂಪೂರ್ಣ ಮಾಲೀಕರಾಗಿ ತಮ್ಮ ಅನುಕೂಲಕ್ಕೆ ಅನುಗುಣವಾಗಿ ಅನುಭವಿಸಬಹುದು ಮತ್ತು ತಮ್ಮ ಇಚ್ಛೆಯಂತೆ ಅನುಸೂಚಿತ ಆಸ್ತಿಯನ್ನು ಮಾರಾಟ ಮಾಡಲು, ಗಿರವಿಡಲು ಅಥವಾ ಬಾಡಿಗೆಗೆ ನೀಡಲು ಅರ್ಹರಾಗಿರುತ್ತಾರೆ.',
  'The Releasee has this day accepted the release of the Schedule property released in his favour by the Releasors. The releasors have delivered physical possession of the schedule property to the releasee and handed over the key of the residential house existing in the schedule property. The release is at liberty to change the katha in his name and the releasors do not have any objection for the same.': 'ಹಕ್ಕು ಬಿಡುಗಡೆದಾರರು ತಮ್ಮ ಪರವಾಗಿ ಹಕ್ಕು ಸ್ವೀಕರಿಸುವವರಿಗೆ ಮಾಡಲಾದ ಅನುಸೂಚಿತ ಆಸ್ತಿಯ ಹಕ್ಕು ಬಿಡುಗಡೆಯನ್ನು ಈ ದಿನ ಸ್ವೀಕರಿಸಿದ್ದಾರೆ. ಹಕ್ಕು ಬಿಡುಗಡೆದಾರರು ಅನುಸೂಚಿತ ಆಸ್ತಿಯ ಭೌತಿಕ ಸ್ವಾಧೀನವನ್ನು ಹಕ್ಕು ಸ್ವೀಕರಿಸುವವರಿಗೆ ಒಪ್ಪಿಸಿ, ಅನುಸೂಚಿತ ಆಸ್ತಿಯಲ್ಲಿರುವ ವಸತಿ ಮನೆಯ ಕೀಲಿಯನ್ನು ಹಸ್ತಾಂತರಿಸಿದ್ದಾರೆ. ಹಕ್ಕು ಸ್ವೀಕರಿಸುವವರು ತಮ್ಮ ಹೆಸರಿನಲ್ಲಿ ಖಾತೆ ಬದಲಾಯಿಸಲು ಸ್ವತಂತ್ರರಾಗಿದ್ದು, ಅದಕ್ಕೆ ಹಕ್ಕು ಬಿಡುಗಡೆದಾರರಿಗೆ ಯಾವುದೇ ಆಕ್ಷೇಪಣೆ ಇರುವುದಿಲ್ಲ.',
  'SCHEDULE PROPERTY': 'ಅನುಸೂಚಿ ಆಸ್ತಿ',
  'Site / property number: ': 'ಸ್ಥಳ / ಆಸ್ತಿ ಸಂಖ್ಯೆ: ',
  'Stage / block: ': 'ಹಂತ / ಬ್ಲಾಕ್: ',
  'Layout / extension: ': 'ಲೇಔಟ್ / ವಿಸ್ತರಣೆ: ',
  'East–West measurement: ': 'ಪೂರ್ವ–ಪಶ್ಚಿಮ ಅಳತೆ: ',
  'North–South measurement: ': 'ಉತ್ತರ–ದಕ್ಷಿಣ ಅಳತೆ: ',
  'Total built-up area: ': 'ಒಟ್ಟು ನಿರ್ಮಿತ ವಿಸ್ತೀರ್ಣ: ',
  'East by : ': 'ಪೂರ್ವಕ್ಕೆ: ',
  'West by : ': 'ಪಶ್ಚಿಮಕ್ಕೆ: ',
  'North by : ': 'ಉತ್ತರಕ್ಕೆ: ',
  'South by : ': 'ದಕ್ಷಿಣಕ್ಕೆ: ',
  'IN WITNESS WHEREOF, the parties have signed this deed of release on the day, month and year first above written in the presence of the witnesses.': 'ಸಾಕ್ಷಿಗಳ ಸಮ್ಮುಖದಲ್ಲಿ, ಮೇಲ್ಕಂಡ ದಿನ, ತಿಂಗಳು ಮತ್ತು ವರ್ಷದಲ್ಲಿ ಪಕ್ಷಗಳು ಈ ಹಕ್ಕು ಬಿಡುಗಡೆ ಪತ್ರಕ್ಕೆ ಸಹಿ ಮಾಡಿದ್ದಾರೆ.',
  'WITNESS:-': 'ಸಾಕ್ಷಿಗಳು:-',
  'RELEASORs': 'ಹಕ್ಕು ಬಿಡುಗಡೆದಾರರು',
  'RELEASEE': 'ಹಕ್ಕು ಸ್ವೀಕರಿಸುವವರು',
};

export const RELEASE_DEED_TRANSLATIONS: Record<string, Partial<Record<DocumentLanguage, ReleaseDeedStaticContent>>> = {
  [RELEASE_DEED_STATIC_CONTENT_VERSION]: {
    [DocumentLanguage.KN]: {
      staticText: RELEASE_DEED_KANNADA_STATIC_TEXT,
      approvedBy: 'User approval via explicit PROCEED; legal review still recommended',
      approvedAt: '2026-09-29',
    },
  },
};

export function hasApprovedReleaseDeedKannadaContent(
  version = RELEASE_DEED_STATIC_CONTENT_VERSION,
): boolean {
  return Boolean(RELEASE_DEED_TRANSLATIONS[version]?.[DocumentLanguage.KN]);
}

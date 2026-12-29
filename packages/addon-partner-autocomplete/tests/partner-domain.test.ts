import { describe, expect, test } from 'bun:test';

import { MAIL_PROVIDERS, emailDomainExtract, getPartnerDomain, urlDomainExtract } from '../index';

describe('emailDomainExtract', () => {
  test('extracts domain', () => {
    expect(emailDomainExtract('info@proximus.be')).toBe('proximus.be');
  });
  test('invalid returns false', () => {
    expect(emailDomainExtract('at@')).toBe(false);
  });
  test('handles name <email>', () => {
    expect(emailDomainExtract('Name <NaMe@DoMaIn.CoM>')).toBe('domain.com');
  });
});

describe('urlDomainExtract', () => {
  test('strips subdomains', () => {
    expect(urlDomainExtract('http://www.info.proximus.be/faq/test')).toBe('proximus.be');
  });
  test('localhost no dot? returns false-ish', () => {
    expect(urlDomainExtract('http://localhost:8069/x')).toBe(false);
  });
});

describe('getPartnerDomain', () => {
  test('email wins when not provider', () => {
    const c = { website: 'http://www.info.proximus.be/faq/test', email: 'info@waterlink.be' };
    // email domain waterlink.be not provider -> returns it (Odoo: email first)
    expect(getPartnerDomain(c.email, c.website)).toBe('waterlink.be');
  });
  test('falls back to website for provider email', () => {
    expect(getPartnerDomain('info@gmail.com', 'http://www.superwebsite.com')).toBe(
      'superwebsite.com',
    );
  });
  test('test cases', () => {
    const company: any = { website: 'http://www.info.proximus.be/faq/test' };
    company.website = 'http://www.info.proximus.be/faq/test';
    expect(getPartnerDomain(company.email, company.website)).toBe('proximus.be');
    company.email = 'info@waterlink.be';
    expect(getPartnerDomain(company.email, company.website)).toBe('waterlink.be');
    company.website = false as any;
    company.email = false as any;
    expect(getPartnerDomain(company.email, company.website)).toBe(false);
    company.email = 'at@';
    expect(getPartnerDomain(company.email, company.website)).toBe(false);
    company.website = 'http://superFalsyWebsiteName';
    expect(getPartnerDomain(company.email, company.website)).toBe(false);
    company.website = 'http://www.superwebsite.com';
    expect(getPartnerDomain(company.email, company.website)).toBe('superwebsite.com');
    company.website = 'http://superwebsite.com';
    expect(getPartnerDomain(company.email, company.website)).toBe('superwebsite.com');
    company.website = 'http://localhost:8069/%7Eguido/Python.html';
    expect(getPartnerDomain(company.email, company.website)).toBe(false);
    company.website = 'http://runbot.odoo.com';
    expect(getPartnerDomain(company.email, company.website)).toBe('odoo.com');
    company.website = 'http://www.example.com/biniou';
    expect(getPartnerDomain(company.email, company.website)).toBe(false);
    company.website = 'http://www.cwi.nl:80/%7Eguido/Python.html';
    expect(getPartnerDomain(company.email, company.website)).toBe('cwi.nl');
  });
  test('object input', () => {
    expect(getPartnerDomain({ email: 'info@waterlink.be', website: 'http://x.com' })).toBe(
      'waterlink.be',
    );
  });
  test('mail providers set present', () => {
    expect(MAIL_PROVIDERS.has('example.com')).toBe(true);
  });
});

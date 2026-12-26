from types import SimpleNamespace

from learning_api.abuse import (
    CLIENT_ADDRESS_HEADER,
    CLIENT_ADDRESS_SIGNATURE_HEADER,
    client_address_signature,
    client_ip,
)

SECRET = "test-secret"
ADDRESS = "203.0.113.7"


def request(headers):
    return SimpleNamespace(client=SimpleNamespace(host="198.51.100.1"), headers=headers)


def test_signature_matches_the_web_proxy():
    assert client_address_signature(SECRET, ADDRESS) == "2122bc91ce2ddbe6a40a41de2babfb9bb875f51ac727e452281448662dca27f5"


def test_signed_client_address_is_used():
    headers = {
        CLIENT_ADDRESS_HEADER: ADDRESS,
        CLIENT_ADDRESS_SIGNATURE_HEADER: client_address_signature(SECRET, ADDRESS),
    }
    assert client_ip(request(headers), trust_proxy_headers=False, proxy_secret=SECRET) == ADDRESS


def test_unsigned_or_wrongly_signed_client_address_is_ignored():
    for signature in ("", "not-a-signature", client_address_signature("other", ADDRESS)):
        headers = {CLIENT_ADDRESS_HEADER: ADDRESS, CLIENT_ADDRESS_SIGNATURE_HEADER: signature}
        assert (
            client_ip(request(headers), trust_proxy_headers=False, proxy_secret=SECRET)
            == "198.51.100.1"
        )


def test_signature_does_not_cover_another_address():
    headers = {
        CLIENT_ADDRESS_HEADER: "203.0.113.8",
        CLIENT_ADDRESS_SIGNATURE_HEADER: client_address_signature(SECRET, ADDRESS),
    }
    assert (
        client_ip(request(headers), trust_proxy_headers=False, proxy_secret=SECRET)
        == "198.51.100.1"
    )


def test_client_address_needs_a_secret():
    headers = {CLIENT_ADDRESS_HEADER: ADDRESS, CLIENT_ADDRESS_SIGNATURE_HEADER: "anything"}
    assert client_ip(request(headers), trust_proxy_headers=False) == "198.51.100.1"


def test_spoofed_leading_forwarded_entry_is_ignored():
    headers = {"x-forwarded-for": "1.2.3.4, 203.0.113.7"}
    assert client_ip(request(headers), trust_proxy_headers=True) == ADDRESS


def test_single_forwarded_entry_is_the_one_the_proxy_added():
    headers = {"x-forwarded-for": ADDRESS}
    assert client_ip(request(headers), trust_proxy_headers=True) == ADDRESS


def test_trusted_hops_pick_the_entry_the_outer_proxy_saw():
    headers = {"x-forwarded-for": "1.2.3.4, 203.0.113.7, 10.0.0.2"}
    assert client_ip(request(headers), trust_proxy_headers=True, trusted_proxy_hops=2) == ADDRESS
    assert (
        client_ip(request(headers), trust_proxy_headers=True, trusted_proxy_hops=5) == "1.2.3.4"
    )


def test_forwarded_header_is_ignored_unless_trusted():
    headers = {"x-forwarded-for": "1.2.3.4, 203.0.113.7"}
    assert client_ip(request(headers), trust_proxy_headers=False) == "198.51.100.1"


def test_signed_client_address_wins_over_forwarded_header():
    headers = {
        "x-forwarded-for": "1.2.3.4, 198.51.100.9",
        CLIENT_ADDRESS_HEADER: ADDRESS,
        CLIENT_ADDRESS_SIGNATURE_HEADER: client_address_signature(SECRET, ADDRESS),
    }
    assert client_ip(request(headers), trust_proxy_headers=True, proxy_secret=SECRET) == ADDRESS

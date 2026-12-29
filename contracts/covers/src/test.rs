use super::*;

fn picture(env: &Env, len: u32, last: u8) -> Bytes {
    let mut b = Bytes::from_slice(env, &[0xff, 0xd8]);
    b.append(&Bytes::from_slice(env, &[7; 48 * 1024]).slice(0..len - 3));
    b.push_back(last);
    b
}

#[test]
fn a_picture_is_kept_under_its_own_hash() {
    let env = Env::default();
    let covers = CoversClient::new(&env, &env.register(Covers, ()));
    let (one, two) = (picture(&env, 20_000, 1), picture(&env, 20_000, 2));
    let name = covers.put(&one);
    let hash: BytesN<32> = env.crypto().sha256(&one).into();
    assert_eq!(name, hash);
    assert_eq!(covers.get(&name), Some(one.clone()));
    assert_eq!(covers.put(&one), name);
    // other bytes never replace it
    assert_ne!(covers.put(&two), name);
    assert_eq!(covers.get(&name), Some(one));
    assert_eq!(covers.get(&BytesN::from_array(&env, &[0; 32])), None);
}

#[test]
fn only_a_picture_of_a_fair_size_is_taken() {
    let env = Env::default();
    let covers = CoversClient::new(&env, &env.register(Covers, ()));
    covers.put(&picture(&env, MAX_BYTES, 1));
    assert_eq!(covers.try_put(&picture(&env, MAX_BYTES + 1, 1)), Err(Ok(Error::BadPicture)));
    assert_eq!(covers.try_put(&Bytes::from_slice(&env, b"<svg/>")), Err(Ok(Error::BadPicture)));
    assert_eq!(covers.try_put(&Bytes::new(&env)), Err(Ok(Error::BadPicture)));
}
